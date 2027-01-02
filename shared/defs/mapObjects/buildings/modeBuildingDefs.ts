import { collider } from "../../../utils/collider.ts";
import { type DeepPartial, util } from "../../../utils/util.ts";
import { v2, type Vec2 } from "../../../utils/v2.ts";
import { randomObstacleType } from "../mapObjectHelpers.ts";
import {
    createBank,
    createBankVault,
    createBarn,
    createBarnBasement,
    createBridgeLarge,
    createCabin,
    createContainer,
    createGreenhouse,
    createHouseRed,
    createHouseRed2,
    createHut,
    createMansion,
    createMansionCellar,
    createOutHouse,
    createPoliceStation,
    createShack,
    createShack2,
    createShack3,
    createTeahouse,
    createTeaHouseComplex,
    createWarehouse,
    createWarehouse2,
    createWarehouse3,
} from "./baseBuildingDefs.ts";
import type { BuildingChildObjType, BuildingDef } from "./buildingDefs.ts";

function createCamp(
    overrides: DeepPartial<BuildingDef>,
    params: { 
        groundTintDk?: number;
        tree?: BuildingChildObjType
        crate?: BuildingChildObjType;
        light?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 22.5)],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(
                    v2.create(10.5, 10),
                    v2.create(5.75, 5.5),
                ),
                color: params.groundTintDk || 0x9e9e9e,
                roughness: 0.1,
                offsetDist: 0,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-1, -15),
                    v2.create(6.25, 4.5),
                ),
                color: params.groundTintDk || 0x9e9e9e,
                roughness: 0.1,
                offsetDist: 0,
            },
        ],
        floor: {
            surfaces: [{ type: "snow", collision: [] }],
            imgs: [],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(15, 15),
                    ),
                    noZoom: true,
                },
            ],
            imgs: [],
        },
        occupiedEmitters: [
            {
                type: "campfire_smoke",
                pos: v2.create(0, 0),
                rot: 0,
                scale: 1,
                layer: 0,
                parentToCeiling: true,
            },
        ],
        healRegions: [
            {
                collision: collider.createCircle(v2.create(0, 0), 15),
                healRate: 2,
            },
        ],
        mapObjects: [
            {
                type: randomObstacleType({ barrel_01: 1, crate_03: 1 }),
                pos: v2.create(3, -16.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ bush_01: 3, cache_06: 1 }),
                pos: v2.create(-14, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: params.light || "",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "campfire_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.crate || "crate_01",
                pos: v2.create(8, 12),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(13, 10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_03x",
                pos: v2.create(8.5, 7.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ tree_09: 3, tree_02: 6, tree_02h: 1 }),
                pos: v2.create(-13.5, 7.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_09",
                pos: v2.create(-7.5, -1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_10",
                pos: v2.create(14, -6),
                scale: 1.1,
                ori: 0,
            },
            {
                type: params.tree || "tree_10",
                pos: v2.create(-9, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "woodpile_03",
                pos: v2.create(-1, -13),
                scale: 1,
                ori: 0,
            },
            {
                type: "woodpile_03",
                pos: v2.create(-3, -17),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createGrassyCover(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(10, 10)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(8, 8)),
                color: 0x75721e,
                roughness: 0.1,
                offsetDist: 0.2,
            },
        ],
        floor: { surfaces: [], imgs: [] },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLargeHut(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(-2.75, 2.25),
                        v2.create(12.5, 8.5),
                    ),
                    color: 0xe7a847,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-1.75, -8.5),
                        v2.create(11.5, 2.25),
                    ),
                    color: 0x5e2d03,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(12.5, -1),
                        v2.create(2.8, 9.75),
                    ),
                    color: 0x5e2d03,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, -22.5),
                        v2.create(2, 12),
                    ),
                    color: 0x5e2d03,
                },
            ],
        },
        terrain: {
            waterEdge: {
                dir: v2.create(0, 1),
                distMin: -12.5,
                distMax: 0,
            },
        },
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(-2.75, 2.25),
                            v2.create(12.5, 8.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(-1.75, -8.5),
                            v2.create(11.5, 2.25),
                        ),
                        collider.createAabbExtents(
                            v2.create(12.5, -1),
                            v2.create(2.75, 9.75),
                        ),
                        collider.createAabbExtents(
                            v2.create(0, -22.75),
                            v2.create(2, 12),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-hut-floor-03.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-hut-floor-02.img",
                    pos: v2.create(0, -22.75),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-2.75, 2.25),
                        v2.create(11.5, 7.5),
                    ),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    pos: v2.create(-2, 2),
                    sprite: "map-building-hut-ceiling-04.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            destroy: {
                wallCount: 5,
                particle: "hutBreak",
                particleCount: 25,
                residue: "map-hut-res-02.img",
            },
        },
        mapObjects: [
            {
                type: "hut_wall_int_10",
                pos: v2.create(-4.75, 4.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_14",
                pos: v2.create(-7.25, 10.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_7",
                pos: v2.create(-14.75, 7.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_window_open_01",
                pos: v2.create(-15, 2.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_7",
                pos: v2.create(-14.75, -2.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_5",
                pos: v2.create(-11.75, -5.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_5",
                pos: v2.create(-2.75, -5.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_window_open_01",
                pos: v2.create(1.25, -6),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_6",
                pos: v2.create(5.75, -5.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_6",
                pos: v2.create(9.25, -3.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_7",
                pos: v2.create(9.25, 7.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_6",
                pos: v2.create(5.75, 10.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_window_open_01",
                pos: v2.create(1.25, 10.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "chest_01",
                pos: v2.create(6.25, -3.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "table_01",
                pos: v2.create(-2, 7),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ barrel_02: 1, barrel_05: 1 }),
                pos: v2.create(4.25, 8),
                scale: 0.9,
                ori: 1,
            },
            {
                type: randomObstacleType({ barrel_02: 1, barrel_05: 1 }),
                pos: v2.create(7, 6.25),
                scale: 0.9,
                ori: 1,
            },
            {
                type: "pot_01",
                pos: v2.create(-7, 8),
                scale: 1,
                ori: 1,
            },
            {
                type: "pot_01",
                pos: v2.create(-12.5, -3.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-12.5, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "bollard_01",
                pos: v2.create(12.5, 7.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "gun_mount_06",
                pos: v2.create(-6.1, 3),
                scale: 1,
                ori: -1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLoggingComplex(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
        chest?: BuildingChildObjType;
        tree?: BuildingChildObjType;
        tree2?: BuildingChildObjType;
        tree3?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false, spawnPriority: 10 },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, -4), v2.create(55, 50)),
        ],
        bridgeLandBounds: [
            collider.createAabbExtents(v2.create(0, -4), v2.create(55, 50)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(55, 55)),
                color: params.groundTintLt || 0x4f4810,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-28.5, 7), v2.create(7, 5)),
                color: params.groundTintDk || 0x5b5a0b,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-24.5, -35),
                    v2.create(5.5, 4.5),
                ),
                color: params.groundTintDk || 0x5b5a0b,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(20, 10), v2.create(20, 30)),
                color: params.groundTintDk || 0x5b5a0b,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(55, 55)),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "container_04",
                pos: v2.create(3.75, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-1.35, 10.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-6, 12.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(-2, 14.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "warehouse_02",
                pos: v2.create(20, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(35, 24.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(35, 29),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(39.75, 27),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree || "tree_07",
                pos: v2.create(47, 13),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree3 || "tree_02",
                pos: v2.create(50.5, 9.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bunker_structure_06",
                pos: v2.create(38, -12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(21, -32),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(21, -37.5),
                scale: 1,
                ori: 3,
            },
            {
                type: params.tree || "tree_07",
                pos: v2.create(45.5, -31.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_07",
                pos: v2.create(40.5, -36.5),
                scale: 1.1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(21.75, -50),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(26.75, -49),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree3 || "tree_02",
                pos: v2.create(44.5, -50.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-9, 34),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree3 || "tree_02",
                pos: v2.create(-13.5, 35.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-16.5, 32),
                scale: 1,
                ori: 3,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-20, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-24.5, 33),
                scale: 1,
                ori: 3,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-31.5, 37),
                scale: 1,
                ori: 2,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-32.5, 32),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-40, 35.5),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-44.5, 32.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-33.5, 23.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-42.75, 21.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-30.5, 9),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.chest || randomObstacleType({ chest_02: 1, case_04: 1 }),
                pos: v2.create(-30.5, 4.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-25.75, 7),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-14.5, 0.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-21, -8.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-36.5, -9),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-34, -11.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-48.5, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ outhouse_01: 5, outhouse_02: 1 }),
                pos: v2.create(-48.5, -14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_01",
                pos: v2.create(-51, -20.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-26.75, -36),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-22, -34),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-14.5, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-11.5, -23),
                scale: 1,
                ori: 2,
            },
            {
                type: params.tree2 || "tree_09",
                pos: v2.create(-15.5, -24),
                scale: 1,
                ori: 0,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-37, -34),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-31, -47),
                scale: 1,
                ori: 0,
            },
            {
                type: "woodpile_02",
                pos: v2.create(-18.75, -45.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-2.5, -35.75),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(0.75, -37.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: params.tree || "tree_07",
                pos: v2.create(1, -33),
                scale: 1.2,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLoggingComplex2(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
        tree_08c?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false, spawnPriority: 10 },
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 40)],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(5, 21.5), v2.create(5.5, 6)),
                color: params.groundTintDk || 0x736a22,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-17.75, -14),
                    v2.create(6, 4.5),
                ),
                color: params.groundTintDk || 0x736a22,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(21.5, -10),
                    v2.create(4.75, 3.5),
                ),
                color: params.groundTintDk || 0x736a22,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: params.tree_08c || "tree_08c",
                pos: v2.create(0, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(2.5, 19.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(7.5, 19),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(3.5, 24.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_04",
                pos: v2.create(-20.5, -13.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-15, -14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(23.5, -9.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(20, -11),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLoggingComplex3(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: {
            grass: true,
            beach: false,
            spawnPriority: 10,
        },
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 32)],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(6.5, 5.5)),
                color: params.groundTintDk || 0x736a22,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(1.75, 2.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 4, crate_19: 1 }),
                pos: v2.create(-1.75, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_09",
                pos: v2.create(2.75, -2.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-2.75, 2.25),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createOasis(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTint?: number;
        centralCrate?: string;
        outerCrate?: string;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 43)],
        mapGroundPatches: [
            {
                bound: collider.createCircle(v2.create(0, 0), 40),
                color: params.groundTint || 0xa6af48,
                roughness: 0.3,
                offsetDist: 2,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        soundEmitters: [
            {
                sound: "ambient_waves_01",
                channel: "ambient",
                pos: v2.create(0, 0),
                range: { min: 15, max: 35 },
                falloff: 1,
                volume: 1,
            },
        ],
        healRegions: [
            {
                collision: collider.createCircle(v2.create(0, 0), 20),
                healRate: 1,
            },
        ],
        mapObjects: [
            //
            // Central Island
            //

            {
                type: "tree_14d",
                pos: v2.create(-1, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(-4.5, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.centralCrate || "crate_09de",
                pos: v2.create(5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_05",
                pos: v2.create(3, 5),
                scale: 1,
                ori: 0,
            },

            //
            // Outer Region
            //

            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(25, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(20, 26),
                scale: 0.9,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(23, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(22, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-17, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-14, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-29, 14),
                scale: 1.2,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-32, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "bush_03",
                pos: v2.create(-33, -4),
                scale: 1.2,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-34, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 3, barrel_05: 1 }),
                pos: v2.create(-28, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-2, -25),
                scale: 1.2,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-7, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(3, -34),
                scale: 1.1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(5, -28),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 3, barrel_05: 1 }),
                pos: v2.create(32, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 3, barrel_05: 1 }),
                pos: v2.create(30, 3.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(30, -4),
                scale: 1.3,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-5, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(3, 28),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-11, 28),
                scale: 1,
                ori: 0,
            },
            {
                type: params.outerCrate || "crate_02",
                pos: v2.create(25, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(23.5, -18.5),
                scale: 1.15,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 2, barrel_01: 1 }),
                pos: v2.create(20, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-22.5, -16),
                scale: 1.15,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-20, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: "bush_03",
                pos: v2.create(-24, -21),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createReserve(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 2.5),
                        v2.create(30, 21),
                    ),
                    color: 0x262220,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-44, 1.5),
                        v2.create(14, 25),
                    ),
                    color: 0x262220,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-22.5, 24.5),
                        v2.create(7.5, 2),
                    ),
                    color: 0x262220,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(44.5, 0),
                        v2.create(14.5, 23.5),
                    ),
                    color: 0x262220,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, -27.5),
                        v2.create(19, 9),
                    ),
                    color: 0x422e2a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(49, 25.5),
                        v2.create(10, 2),
                    ),
                    color: 0x422e2a,
                },
            ],
        },
        terrain: { grass: true, beach: false },
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "house",
                    collision: [
                        // Lounge / Bar 1
                        collider.createAabbExtents(
                            v2.create(-36.75, 7.5),
                            v2.create(21.25, 12),
                        ),
                        // Lounge / Bar 2
                        collider.createAabbExtents(
                            v2.create(-42, 23.25),
                            v2.create(16, 3.75),
                        ),
                        // Meeting Room
                        collider.createAabbExtents(
                            v2.create(-44, -13.5),
                            v2.create(14, 9),
                        ),
                        // Employee / Bay Lounge
                        collider.createAabbExtents(
                            v2.create(44, -10.5),
                            v2.create(14.5, 13),
                        ),
                        // Hallway
                        collider.createAabbExtents(
                            v2.create(41.5, 9.5),
                            v2.create(2.5, 7),
                        ),
                        // Foyer
                        collider.createAabbExtents(
                            v2.create(7, 3),
                            v2.create(22.5, 20.5),
                        ),
                        // Entrance
                        collider.createAabbExtents(
                            v2.create(0, -25.5),
                            v2.create(18, 8),
                        ),
                    ],
                },
                {
                    type: "tile",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(-22.5, -11),
                            v2.create(6.5, 6.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(34, 12.5),
                            v2.create(4.5, 10.5),
                        ),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        // Loading Bay 1
                        collider.createAabbExtents(
                            v2.create(51.5, 16.5),
                            v2.create(6.5, 11),
                        ),
                        // Loading Bay 2
                        collider.createAabbExtents(
                            v2.create(42, 22),
                            v2.create(3, 5.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-reserve-floor-04.img",
                    pos: v2.create(0, -25.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-floor-01.img",
                    pos: v2.create(-37, 2),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-floor-02.img",
                    pos: v2.create(7, 2.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-floor-03.img",
                    pos: v2.create(44, 2),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 1), v2.create(68, 38)),
        ],
        ceiling: {
            zoomRegions: [
                // Meeting Room
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-44, -13.5),
                        v2.create(14, 9),
                    ),
                },
                // Bar / Lounge
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-37, 11),
                        v2.create(21, 15.5),
                    ),
                    zoom: 36,
                },
                // Greenery
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-22.5, -11),
                        v2.create(6.5, 6.5),
                    ),
                },
                // Main Foyer
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(7, 2.5),
                        v2.create(23, 20),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(9, 24.5),
                        v2.create(8, 2),
                    ),
                    zoom: 36,
                },
                // Right Wing
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(44, 0),
                        v2.create(14, 22.5),
                    ),
                },
                // Ramp / Loading Bay
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(46, 26.5),
                        v2.create(13, 4),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(46, 28),
                        v2.create(14.5, 4.5),
                    ),
                },
                // Main Entrance
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, -25.5),
                        v2.create(18, 8),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, -27),
                        v2.create(20, 8.5),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 2.75,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [
                {
                    sprite: "map-building-reserve-ceiling-01.img",
                    pos: v2.create(-44, 2),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-ceiling-02.img",
                    pos: v2.create(0, 4.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-ceiling-03.img",
                    pos: v2.create(44, 2.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-ceiling-04.img",
                    pos: v2.create(0, -26.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-chimney-01.img",
                    pos: v2.create(-34.5, 11),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    removeOnDamaged: true,
                },
            ],
        },
        occupiedEmitters: [
            {
                type: "cabin_smoke_parent",
                pos: v2.create(0, 0),
                rot: 0,
                scale: 1,
                layer: 0,
                parentToCeiling: true,
            },
        ],
        mapObjects: [
            //
            // Unbreakable Walls
            //

            {
                type: "metal_wall_ext_7",
                pos: v2.create(30.5, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_10",
                pos: v2.create(36, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_1",
                pos: v2.create(39.5, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_2",
                pos: v2.create(31, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_2",
                pos: v2.create(37, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_4",
                pos: v2.create(-28, 27),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_6",
                pos: v2.create(-15.5, 16.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_7",
                pos: v2.create(15.5, 17),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_8",
                pos: v2.create(-2.5, 18.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_8",
                pos: v2.create(2, 17),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_10",
                pos: v2.create(-15.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_10",
                pos: v2.create(-58.5, -18.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_10",
                pos: v2.create(-53, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_10",
                pos: v2.create(-35, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_10",
                pos: v2.create(29.5, -2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_11",
                pos: v2.create(-52.5, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_11",
                pos: v2.create(52.5, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_12",
                pos: v2.create(29.5, -17.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_14",
                pos: v2.create(37, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_14",
                pos: v2.create(44.5, 9.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_18",
                pos: v2.create(-6, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_20",
                pos: v2.create(-29.5, -13.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_20",
                pos: v2.create(58.5, -13.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_22",
                pos: v2.create(38.5, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_23",
                pos: v2.create(26.5, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_25",
                pos: v2.create(-16.5, -18),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_25",
                pos: v2.create(58.5, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_25",
                pos: v2.create(16.5, -18),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_25",
                pos: v2.create(-45.5, 27),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_11",
                pos: v2.create(-35.5, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_38",
                pos: v2.create(-58.5, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_2x10",
                pos: v2.create(28, -2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_2x11",
                pos: v2.create(-20.5, 26.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_2x11",
                pos: v2.create(-20.5, 20.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_2x11",
                pos: v2.create(23.5, -16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_perm_wall_ext_3x4",
                pos: v2.create(-16.5, 23.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_perm_wall_ext_3x13",
                pos: v2.create(51.5, 4),
                scale: 1,
                ori: 1,
            },

            //
            // Breakable Walls
            //

            {
                type: "reserve_wall_int_3",
                pos: v2.create(20.5, 9),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_3",
                pos: v2.create(27.5, 9),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_3",
                pos: v2.create(18.5, -14),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_wall_int_3",
                pos: v2.create(18.5, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_wall_int_4",
                pos: v2.create(-5, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_4",
                pos: v2.create(-13, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_5",
                pos: v2.create(18.5, 1),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_wall_int_5",
                pos: v2.create(18.5, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_wall_int_6",
                pos: v2.create(29.5, 19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_wall_int_8",
                pos: v2.create(34, 11),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_9",
                pos: v2.create(53.5, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_12",
                pos: v2.create(9, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_10",
                pos: v2.create(29.5, 7.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_wall_int_13",
                pos: v2.create(-22.5, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_wall_int_16",
                pos: v2.create(44.5, -5.5),
                scale: 1,
                ori: 0,
            },

            //
            // Windows
            //

            {
                type: "house_window_01",
                pos: v2.create(-31.5, 27.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "reserve_window_01",
                pos: v2.create(-44, -23.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_01",
                pos: v2.create(-58.75, -12),
                scale: 1,
                ori: 0,
            },

            //
            // Entrance
            //

            {
                type: "house_door_01",
                pos: v2.create(4, -18),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_01",
                pos: v2.create(-4, -18),
                scale: 1,
                ori: 3,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(-13.5, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(-13.5, -29),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(-6.5, -29),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(13.5, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(13.5, -29),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(6.5, -29),
                scale: 1,
                ori: 0,
            },

            //
            // Bar / Lounge
            //

            {
                type: "house_door_01",
                pos: v2.create(-15.5, 5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(-15.5, 13.5),
                scale: 1,
                ori: 2,
            },

            {
                type: "couch_03",
                pos: v2.create(-17.5, -2),
                scale: 1,
                ori: 1,
            },
            {
                type: "couch_02",
                pos: v2.create(-22, -2),
                scale: 1,
                ori: 2,
            },
            {
                type: "couch_03",
                pos: v2.create(-17.5, 1),
                scale: 1,
                ori: 2,
            },
            {
                type: "table_03",
                pos: v2.create(-22, 2.25),
                scale: 1,
                ori: 2,
            },
            {
                type: "chair_02",
                pos: v2.create(-49.5, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_02",
                pos: v2.create(-50, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bush_02",
                pos: v2.create(-56, -1.25),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: randomObstacleType({ gun_mount_02: 4, gun_mount_01: 1 }),
                pos: v2.create(-52, -2.75),
                scale: 1,
                ori: 2,
            },
            {
                type: "reserve_bar_back",
                pos: v2.create(-57.25, 7.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-54.5, 8.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "bottle_01",
                pos: v2.create(-57.25, 11.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_04",
                pos: v2.create(-57.25, 10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_05",
                pos: v2.create(-57.25, 9),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_05",
                pos: v2.create(-57.25, 6.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_04",
                pos: v2.create(-57.25, 4),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_05",
                pos: v2.create(-57.25, 3),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "reserve_bar_large",
                pos: v2.create(-51.5, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_bar_small",
                pos: v2.create(-54, 14),
                scale: 1,
                ori: 1,
            },
            {
                type: "bottle_04",
                pos: v2.create(-51.25, 13.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-51, 12.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-51.75, 9.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_04",
                pos: v2.create(-51, 6),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_05",
                pos: v2.create(-51.75, 5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-52, 2),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_04",
                pos: v2.create(-53.75, 14.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-55, 14),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "piano_01",
                pos: v2.create(-42.5, 25.15),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(-42.25, 16.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(-39.5, 18.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "table_03",
                pos: v2.create(-42, 18.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(-37, 5),
                scale: 1,
                ori: 2,
            },
            {
                type: "chair_01",
                pos: v2.create(-39.75, 3),
                scale: 1,
                ori: 3,
            },
            {
                type: "table_03",
                pos: v2.create(-37, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "stove_02",
                pos: v2.create(-34.5, 11),
                scale: 1,
                ori: 0,
            },
            {
                type: "bush_02",
                pos: v2.create(-18, 17.25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 1, barrel_05: 1 }),
                pos: v2.create(-22.75, 17.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ barrel_02: 1, barrel_05: 1 }),
                pos: v2.create(-32, -1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-36.75, 24.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_14a",
                pos: v2.create(-55.5, 24),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_14",
                pos: v2.create(-50.5, 22),
                scale: 1,
                ori: 0,
            },
            {
                type: "rack_01",
                pos: v2.create(-55.5, 19),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-42, 9.5),
                scale: 1,
                ori: 0,
            },

            //
            // Greenery
            //

            {
                type: "tree_interior_01de",
                pos: v2.create(-22.5, -11),
                scale: 1.15,
                ori: 0,
            },
            {
                type: randomObstacleType({ "": 1, bush_02: 3, bush_03: 1, bush_07sp: 1 }),
                pos: v2.create(-19, -7.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: randomObstacleType({ bush_02: 1, bush_03: 1, bush_07sp: 1 }),
                pos: v2.create(-19, -14.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: randomObstacleType({ bush_02: 1, bush_03: 1, bush_07sp: 1 }),
                pos: v2.create(-26.25, -7.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "loot_tier_leaf_pile",
                pos: v2.create(-26.25, -7.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "loot_tier_leaf_pile",
                pos: v2.create(-19, -14.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "glass_wall_13",
                pos: v2.create(-15.5, -11),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_05",
                pos: v2.create(-27, -14),
                scale: 1,
                ori: 0,
            },

            //
            // Meeting Room
            //

            {
                type: "house_door_01",
                pos: v2.create(-40, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_01",
                pos: v2.create(-48, -4),
                scale: 1,
                ori: 3,
            },
            {
                type: "refrigerator_01",
                pos: v2.create(-56.25, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "rack_01",
                pos: v2.create(-52.5, -6.05),
                scale: 1,
                ori: 0,
            },
            {
                type: "screen_01",
                pos: v2.create(-31, -13.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(-44.5, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(-50, -16.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(-38, -16),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(-37.25, -11),
                scale: 1,
                ori: 2,
            },
            {
                type: "chair_01",
                pos: v2.create(-42, -10.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "chair_01",
                pos: v2.create(-47, -11),
                scale: 1,
                ori: 2,
            },
            {
                type: "table_05",
                pos: v2.create(-45, -13.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "chest_02",
                pos: v2.create(-32.4, -20.75),
                scale: 1,
                ori: 2,
            },
            {
                type: "bush_02",
                pos: v2.create(-55.75, -20.25),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: randomObstacleType({ bookshelf_01: 3, bookshelf_02: 1 }),
                pos: v2.create(-33.75, -5.75),
                scale: 1,
                ori: 0,
            },

            //
            // Bathrooms
            //

            {
                type: randomObstacleType({ toilet_01: 5, toilet_02: 1 }),
                pos: v2.create(35.75, 6.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_door_01",
                pos: v2.create(32, 2),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({ toilet_01: 5, toilet_02: 1 }),
                pos: v2.create(35.75, 14.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "stand_01",
                pos: v2.create(31.35, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: "sink_01",
                pos: v2.create(36, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(29.5, 12.5),
                scale: 1,
                ori: 0,
            },

            //
            // Supply Room
            //

            {
                type: "house_door_01",
                pos: v2.create(-11, 15),
                scale: 1,
                ori: 3,
            },
            {
                type: "rack_01",
                pos: v2.create(-13.4, 20.4),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_02",
                pos: v2.create(-5, 17.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(-7, 20.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "decal_web_01",
                pos: v2.create(-5.1, 20.5),
                scale: 0.9,
                ori: 3,
            },

            //
            // Main Foyer
            //

            {
                type: "stairs_02",
                pos: v2.create(2, 20),
                scale: 1,
                ori: 3,
            },
            {
                type: "stairs_03",
                pos: v2.create(14.5, 20),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_03",
                pos: v2.create(0, 14.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "table_03",
                pos: v2.create(-10, -13),
                scale: 1,
                ori: 2,
            },
            {
                type: "chair_01",
                pos: v2.create(-10, -10.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "chair_01",
                pos: v2.create(-10, -15.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(-13, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-12.5, -1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "couch_01",
                pos: v2.create(11, -16),
                scale: 1,
                ori: 2,
            },
            {
                type: "table_03",
                pos: v2.create(8.5, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(6, 1.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "chair_01",
                pos: v2.create(8.75, 4),
                scale: 1,
                ori: 2,
            },
            {
                type: "table_03",
                pos: v2.create(9.5, -7),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(26.5, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(21.5, 19.75),
                scale: 1,
                ori: 0,
            },

            //
            // Reception
            //

            {
                type: "house_door_01",
                pos: v2.create(22, 9),
                scale: 1,
                ori: 3,
            },
            {
                type: "bank_window_01",
                pos: v2.create(18.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "bank_window_01",
                pos: v2.create(18.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "bank_window_01",
                pos: v2.create(18.5, -11),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_02",
                pos: v2.create(21, -3),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(21.5, -9.75),
                scale: 1,
                ori: 2,
            },
            {
                type: "rack_01",
                pos: v2.create(27.4, 4.6),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({ deposit_box_01: 7, deposit_box_02: 1 }),
                pos: v2.create(23.5, -16.25),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_01: 7, deposit_box_02: 1 }),
                pos: v2.create(27.75, -2),
                scale: 1,
                ori: 3,
            },

            //
            // Employee / Loading Lounge
            //

            {
                type: "house_door_01",
                pos: v2.create(29.5, -11.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(45, -13),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_door_01",
                pos: v2.create(40, 16),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_window_01",
                pos: v2.create(58.75, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(45.5, -23.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(41.5, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: "table_03",
                pos: v2.create(38, -10),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(42, -10.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(37.5, -7.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ barrel_02: 1, barrel_05: 1 }),
                pos: v2.create(39, -14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(30.65, -18.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(33.5, -21.85),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(38.5, -21.85),
                scale: 1,
                ori: 2,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(34, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "refrigerator_01",
                pos: v2.create(56.5, -15.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "chest_02",
                pos: v2.create(56.35, -20),
                scale: 1,
                ori: 3,
            },
            {
                type: "table_01d",
                pos: v2.create(54, -9.85),
                scale: 1,
                ori: 0,
            },
            {
                type: "couch_01",
                pos: v2.create(53.5, -6.75),
                scale: 1,
                ori: 2,
            },
            {
                type: "rack_01",
                pos: v2.create(47.1, 0.9),
                scale: 1,
                ori: 0,
            },
            {
                type: "screen_01",
                pos: v2.create(53.5, 1.5),
                scale: 1,
                ori: 2,
            },

            //
            // Loading Bay Exterior
            //

            {
                type: "sandbags_02",
                pos: v2.create(47.5, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_02",
                pos: v2.create(34.25, 28.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(33.75, 33.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(28, 29.75),
                scale: 1,
                ori: 1,
            },

            //
            // Exterior
            //

            {
                type: "decal_pipe_01",
                pos: v2.create(6, 27),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(13, 25.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(18, 25.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-44, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_06",
                pos: v2.create(-39.5, 30.5),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createReserveBasement(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(40, 30),
                    ),
                    color: 0x775529,
                },
            ],
        },
        terrain: { grass: true, beach: false },
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "bunker",
                    // Main Room
                    collision: [
                        collider.createAabbExtents(
                            v2.create(-6.5, 1),
                            v2.create(9, 21.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(10, -12.5),
                            v2.create(7.5, 8),
                        ),
                        collider.createAabbExtents(
                            v2.create(-21, -2.5),
                            v2.create(5.5, 10),
                        ),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        // Parking Lot Entrance
                        collider.createAabbExtents(
                            v2.create(37, 11.5),
                            v2.create(6.5, 7),
                        ),
                        // Parking Lot 1
                        collider.createAabbExtents(
                            v2.create(43.5, -8),
                            v2.create(13, 12.5),
                        ),
                        // Parking Lot 2
                        collider.createAabbExtents(
                            v2.create(24, -14.5),
                            v2.create(6.5, 6),
                        ),
                    ],
                },
                {
                    type: "brick",
                    collision: [
                        // Cellar / Lounge Entrance
                        collider.createAabbExtents(
                            v2.create(-18.5, 26.5),
                            v2.create(14, 4),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-reserve-basement-floor-02.img",
                    pos: v2.create(2, 1),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-basement-floor-01.img",
                    pos: v2.create(-21, 26.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-basement-floor-03.img",
                    pos: v2.create(-21, -2.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-basement-floor-04.img",
                    pos: v2.create(40.5, -8),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-reserve-basement-floor-05.img",
                    pos: v2.create(37, 11.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(70, 35)),
        ],
        ceiling: {
            zoomRegions: [
                // Music-required encompassing ceiling
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(60, 35),
                    ),
                },
                // Cellar Entrance
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-22, 27),
                        v2.create(17.5, 4),
                    ),
                },
                // Parking Lot Ramp
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(37, 11.5),
                        v2.create(6.5, 7),
                    ),
                },
                // Parking Lot
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(23.5, -14.5),
                        v2.create(7, 6),
                    ),
                    zoom: 36,
                },
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(43.5, -8),
                        v2.create(13, 12.5),
                    ),
                    zoom: 36,
                },
                // Basement
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-11.75, 1),
                        v2.create(14.75, 22),
                    ),
                    zoom: 36,
                },
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(9.75, -12.25),
                        v2.create(6.75, 8.75),
                    ),
                    zoom: 36,
                },
            ],
            vision: {
                dist: 5.5,
                width: 2.75,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [],
        },
        mapObjects: [
            //
            // Unbreakable Walls
            //

            {
                type: "metal_wall_ext_2",
                pos: v2.create(-14.5, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_5",
                pos: v2.create(-7, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_2x2",
                pos: v2.create(16.5, -9.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_2x2",
                pos: v2.create(16.5, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_4",
                pos: v2.create(17, -6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_5",
                pos: v2.create(-3, 28),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_7",
                pos: v2.create(-1, 24),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_8",
                pos: v2.create(-17, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_8",
                pos: v2.create(-36.5, 29),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-20, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-20, 9),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_10",
                pos: v2.create(-17, 15.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "concrete_wall_ext_thicker_10",
                pos: v2.create(-41, 25.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_12",
                pos: v2.create(24.5, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_13",
                pos: v2.create(53, 6),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_14",
                pos: v2.create(-8.5, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_14",
                pos: v2.create(45, 11.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "concrete_wall_ext_thicker_19",
                pos: v2.create(37, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_24",
                pos: v2.create(29, 6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_24",
                pos: v2.create(44.5, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_25",
                pos: v2.create(-28, 22),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_27",
                pos: v2.create(58, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_34",
                pos: v2.create(-18.5, 32),
                scale: 1,
                ori: 1,
            },

            //
            // Cellar / Lounge Entrance
            //
            {
                type: "house_door_02",
                pos: v2.create(-9.5, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ barrel_03: 3, barrel_04: 1 }),
                pos: v2.create(-28.75, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_03: 3, barrel_04: 1 }),
                pos: v2.create(-24.75, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_03: 3, barrel_04: 1 }),
                pos: v2.create(-18.25, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_03: 3, barrel_04: 1 }),
                pos: v2.create(-14.25, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 1, barrel_05: 1 }),
                pos: v2.create(-6.5, 28.75),
                scale: 0.9,
                ori: 1,
            },
            {
                type: randomObstacleType({ barrel_01: 1, barrel_02: 1 }),
                pos: v2.create(-6.5, 25.25),
                scale: 0.9,
                ori: 0,
                inheritOri: false,
            },

            //
            // Main Room
            //

            {
                type: "bathhouse_column_1",
                pos: v2.create(-6.5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(-6.5, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: "bathhouse_column_1",
                pos: v2.create(-6.5, -14),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(1.5, -14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(4, -9.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(6.5, -14.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(0.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(0.5, 0.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "power_box_01",
                pos: v2.create(-14.25, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-13.5, -18.5),
                scale: 1,
                ori: 0,
            },

            //
            // Parking Lot
            //

            {
                type: "house_door_02",
                pos: v2.create(16.5, -18.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_02",
                pos: v2.create(16.5, -10.5),
                scale: 1,
                ori: 2,
            },

            {
                type: "sandbags_01",
                pos: v2.create(47.5, -10),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(54, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(49.5, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(33.5, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(31, -18),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(49.5, -18.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(54, -18.5),
                scale: 1,
                ori: 1,
            },

            //
            // Room Structures
            //

            {
                type: "reserve_vault_01",
                pos: v2.create(-40.5, -2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_armory_01",
                pos: v2.create(11.5, 9.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_security_01",
                pos: v2.create(15.5, -26.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "control_panel_07de",
                pos: v2.create(18.5, -23.25),
                scale: 1,
                ori: 0,
            },

            //
            // Camera Decals
            //

            {
                type: "decal_camera_01",
                pos: v2.create(55.75, 3.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "decal_camera_01",
                pos: v2.create(19, -9.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "decal_camera_01",
                pos: v2.create(1.75, 11),
                scale: 1,
                ori: 3,
            },
            {
                type: "decal_camera_01",
                pos: v2.create(-21.5, 29.75),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createReserveArmory(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [],
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "bunker",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(9, 14),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-reserve-sideroom-01.img",
                    pos: v2.create(0, -0.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(8.5, 13),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 3.25,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [
                {
                    sprite: "map-building-reserve-sideroom-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            // Walls
            {
                type: "metal_wall_ext_thick_5",
                pos: v2.create(-4.5, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thick_5",
                pos: v2.create(4.5, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thick_16",
                pos: v2.create(-1, 14),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thick_23",
                pos: v2.create(-8, -2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thick_28",
                pos: v2.create(8, 0),
                scale: 1,
                ori: 0,
            },

            // Objects
            {
                type: "lab_door_01",
                pos: v2.create(-2, -13),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_door_02",
                pos: v2.create(-8.5, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(-7.25, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(-7.25, -2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(-7.25, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(7.25, -1),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(7.25, 3.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({ locker_01: 9, locker_02: 1 }),
                pos: v2.create(7.25, 8),
                scale: 1,
                ori: 3,
            },
            {
                type: "chest_02",
                pos: v2.create(0, 0.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_06",
                pos: v2.create(0, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(0, 5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(5, -10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "decal_camera_01",
                pos: v2.create(6.25, 12),
                scale: 1,
                ori: 3,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createReserveSecurity(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [],
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "bunker",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0.5),
                            v2.create(15, 5.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-reserve-sideroom-02.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0.5),
                        v2.create(14, 5),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 3.25,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [
                {
                    sprite: "map-building-reserve-sideroom-ceiling-02.img",
                    pos: v2.create(0, 0.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            // Walls
            {
                type: "metal_wall_ext_2",
                pos: v2.create(13, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_16",
                pos: v2.create(-2, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_13",
                pos: v2.create(15.5, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_13",
                pos: v2.create(-15.5, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_28",
                pos: v2.create(0, -5.5),
                scale: 1,
                ori: 1,
            },

            // Objects
            {
                type: "house_door_02",
                pos: v2.create(-14, 5.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "reserve_window_01",
                pos: v2.create(9, 5.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(12.5, 2.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(-1.5, 1.5),
                scale: 1,
                ori: 0,
            },
            // {
            //     type: "control_panel_01",
            //     pos: v2.create(3, 3.25),
            //     scale: 1,
            //     ori: 0,
            // },
            {
                type: "control_panel_06",
                pos: v2.create(-2.5, 3.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-11.5, -1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "refrigerator_01",
                pos: v2.create(8.75, -2.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "vending_01",
                pos: v2.create(12.25, -2.5),
                scale: 1,
                ori: 2,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createReserveVault(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [],
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "container",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(14, 13),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-reserve-vault-01.img",
                    pos: v2.create(-1, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14, 13),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 2.75,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [
                {
                    sprite: "map-building-reserve-vault-ceiling-01.img",
                    pos: v2.create(-0.5, 0),
                    scale: 1,
                    alpha: 1,
                    tint: 0x5f5f5f,
                },
            ],
        },
        puzzle: {
            name: "reserve_vault",
            completeUseType: "vault_door_reserve",
            completeOffDelay: 1,
            completeUseDelay: 4.1,
            errorResetDelay: 1,
            pieceResetDelay: 6,
            sound: {
                fail: "door_error_01",
                complete: "vault_change_01",
            },
        },
        mapObjects: [
            // Walls
            {
                type: "metal_wall_ext_thicker_32",
                pos: v2.create(-15.5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_30",
                pos: v2.create(1, 14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_30",
                pos: v2.create(1, -14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thick_8",
                pos: v2.create(15, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thick_8",
                pos: v2.create(15, 9),
                scale: 1,
                ori: 0,
            },

            // Doors
            {
                type: "vault_door_reserve",
                pos: v2.create(16, 5),
                scale: 1,
                ori: 2,
            },

            // Puzzle
            {
                type: "switch_01",
                pos: v2.create(17.5, 10),
                scale: 1,
                ori: 0,
                puzzlePiece: "3",
            },
            {
                type: "switch_01",
                pos: v2.create(20.5, 10),
                scale: 1,
                ori: 0,
                puzzlePiece: "2",
            },
            {
                type: "switch_01",
                pos: v2.create(23.5, 10),
                scale: 1,
                ori: 0,
                puzzlePiece: "5",
            },
            {
                type: "switch_01",
                pos: v2.create(17.5, -10),
                scale: 1,
                ori: 2,
                puzzlePiece: "1",
            },
            {
                type: "switch_01",
                pos: v2.create(20.5, -10),
                scale: 1,
                ori: 2,
                puzzlePiece: "2",
            },
            {
                type: "switch_01",
                pos: v2.create(23.5, -10),
                scale: 1,
                ori: 2,
                puzzlePiece: "4",
            },

            // Objects
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(-14.75, 8.25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(-14.75, -8.25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(-10.25, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(-5, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(5, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(10.25, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(-10.25, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(-5, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(5, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ deposit_box_02: 4, deposit_box_03: 1 }),
                pos: v2.create(10.25, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(6.5, 6.25),
                scale: 1.1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(1.5, 7),
                scale: 1.1,
                ori: 1,
            },
            {
                type: "crate_05",
                pos: v2.create(-7.75, -6.75),
                scale: 1.1,
                ori: 0,
            },
            {
                type: "case_07de",
                pos: v2.create(-7.25, 5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_05",
                pos: v2.create(8.5, -4.5),
                scale: 1.1,
                ori: 3,
            },
            {
                type: "crate_05",
                pos: v2.create(4, -7.5),
                scale: 1.1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "safe_01de",
                pos: v2.create(-3.75, -6.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "gun_mount_06",
                pos: v2.create(-13.25, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "toilet_05",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createStatue(overrides: DeepPartial<BuildingDef>, params: { statue?: BuildingChildObjType }): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        ori: 0,
        terrain: {},
        zIdx: 2,
        floor: {
            surfaces: [
                {
                    type: "container",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(-0.5, 0),
                            v2.create(3.25, 2),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-generic-floor-01.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "metal_wall_ext_short_6",
                pos: v2.create(2.2, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_short_7",
                pos: v2.create(-1, 2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_short_7",
                pos: v2.create(-1, -2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: params.statue,
                pos: v2.create(-1, 0),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createShilo(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, color: 0x317120, scale: 1 },
        terrain: { grass: true, beach: false },
        teamId: 2,
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, -1), v2.create(17, 15)),
        ],
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(15, 12),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-shilo-floor-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(0, -13),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14.5, 11.5),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14.5, 11.5),
                    ),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: "map-building-shilo-ceiling-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            {
                type: "metal_wall_ext_12_5",
                pos: v2.create(7.75, 11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_12_5",
                pos: v2.create(-7.75, 11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(8.5, -11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(-8.5, -11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_23",
                pos: v2.create(-14.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_23",
                pos: v2.create(14.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "silo_01po",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(-2, -12),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_window_01",
                pos: v2.create(0, 11.75),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createStatueUnderground(overrides: DeepPartial<BuildingDef>, params: { crate: string }): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: false, color: 0x665a4e, scale: 1 },
        terrain: { grass: true, beach: false },
        zIdx: 0,
        floor: {
            surfaces: [
                {
                    type: "bunker",
                    collision: [
                        collider.createAabbExtents(v2.create(6.5, 0), v2.create(4, 3)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-statue-chamber-floor-01.img",
                    pos: v2.create(3.5, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(6.5, 0),
                        v2.create(4, 3),
                    ),
                },
            ],
            imgs: [
                {
                    sprite: "",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            vision: { dist: 5, width: 3 },
        },
        mapObjects: [
            {
                type: "concrete_wall_ext_6",
                pos: v2.create(-4, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_15",
                pos: v2.create(3, 3.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_15",
                pos: v2.create(3, -3.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_10",
                pos: v2.create(12, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.crate,
                pos: v2.create(8.5, 0),
                scale: 0.75,
                ori: 0,
                inheritOri: false,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createSavannahPatch(
    overrides: DeepPartial<BuildingDef>,
    params: {
        grass_color?: number;
        tree_large?: BuildingChildObjType;
        tree_small?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(20, 16)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(8, 15), v2.create(5, 4)),
                color: 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-6, -12),
                    v2.create(7, 3),
                ),
                color: 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-18, 8), v2.create(3, 4)),
                color: 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(16, -8), v2.create(3, 6)),
                color: 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(16, 12)),
                color: params.grass_color || 0xffc600,
                roughness: 0.1,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    data: { isBright: true },
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(16, 12),
                        ),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "crate_21",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree_large || "tree_12",
                pos: v2.create(-13, 5.5),
                scale: 1.1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_12",
                pos: v2.create(10.5, -5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_01sv",
                pos: v2.create(7, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "bush_01sv",
                pos: v2.create(-8, -10),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createKopjePatch(overrides: DeepPartial<BuildingDef>, params: {
    grass_color?: number;
    tree_large?: BuildingChildObjType;
    tree_small?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(45, 35)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(40, 30)),
                color: params.grass_color || 0xffc600,
                roughness: 0.2,
                offsetDist: 3,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(16, 12)),
                color: 0x597312,
                roughness: 0.2,
                offsetDist: 1,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "crate_21",
                pos: v2.create(-2.5, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_21",
                pos: v2.create(2.5, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(0, 5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(0, -5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 3, "": 1 }),
                pos: v2.create(-39.5, 30.5),
                scale: 0.95,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 3, "": 1 }),
                pos: v2.create(-41.5, 26),
                scale: 0.95,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 3, "": 1 }),
                pos: v2.create(39.5, -30.5),
                scale: 0.95,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_01: 3, "": 1 }),
                pos: v2.create(41.5, -26),
                scale: 0.95,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree_large || "tree_12",
                pos: v2.create(34, 22.5),
                scale: 1.05,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_12",
                pos: v2.create(-34.5, -23),
                scale: 0.95,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_12",
                pos: v2.create(22.5, -14),
                scale: 0.95,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_01sv",
                pos: v2.create(21.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_01sv",
                pos: v2.create(11, -15),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_01sv",
                pos: v2.create(-19, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_01sv",
                pos: v2.create(-10, 13),
                scale: 1,
                ori: 0,
            },
            {
                type: "stone_07",
                pos: v2.create(-20, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "stone_07",
                pos: v2.create(15.5, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "stone_07",
                pos: v2.create(-13.5, -12.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "kopje_brush_01",
                pos: v2.create(-40, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: "kopje_brush_01",
                pos: v2.create(-40, 6),
                scale: 1,
                ori: 2,
            },
            {
                type: "kopje_brush_01",
                pos: v2.create(40, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: "kopje_brush_01",
                pos: v2.create(40, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "kopje_brush_01",
                pos: v2.create(0, 28),
                scale: 1,
                ori: 1,
            },
            {
                type: "kopje_brush_01",
                pos: v2.create(0, -28),
                scale: 1,
                ori: 3,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createPerch(overrides: DeepPartial<BuildingDef>) {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, color: 0x1d3900, scale: 1 },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(7, 8)),
        ],
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(4.25, 5),
                        ),
                        collider.createAabbExtents(
                            v2.create(5, 0),
                            v2.create(1.25, 2),
                        ),
                        collider.createAabbExtents(
                            v2.create(-5, 0),
                            v2.create(1.25, 2),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-perch-floor.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [],
            imgs: [
                {
                    sprite: "map-building-perch-ceiling.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            destroy: {
                wallCount: 5,
                particleCount: 15,
                particle: "shackGreenBreak",
                residue: "map-perch-res-01.img",
            },
        },
        mapObjects: [
            {
                type: "loot_tier_1",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_wall_int_2",
                pos: v2.create(3.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_wall_int_2",
                pos: v2.create(-3.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_wall_int_2",
                pos: v2.create(3.5, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_wall_int_2",
                pos: v2.create(-3.5, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_wall_int_2_5",
                pos: v2.create(2.75, -4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barn_wall_int_2_5",
                pos: v2.create(-2.75, -4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barn_wall_int_2_5",
                pos: v2.create(2.75, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barn_wall_int_2_5",
                pos: v2.create(-2.75, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_broken_01",
                pos: v2.create(0, 4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_broken_01",
                pos: v2.create(0, -4.75),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createJunglePatch(overrides: DeepPartial<BuildingDef>, params: {
    grass_color?: number;
    tree_large?: BuildingChildObjType;
    tree_small?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(18, 18)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({
                    loot_tier_1: 1,
                    loot_tier_2: 1,
                    loot_tier_surviv: 1,
                }),
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(8, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(9, -4),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-8, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-2, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01ju: 5,
                    brush_02ju: 5,
                    brush_03ju: 3,
                    "": 1,
                }),
                pos: v2.create(0, 0),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01ju: 5,
                    brush_02ju: 5,
                    brush_03ju: 3,
                    "": 1,
                }),
                pos: v2.create(1, 6),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01ju: 5,
                    brush_02ju: 5,
                    brush_03ju: 3,
                    "": 1,
                }),
                pos: v2.create(-4, 3),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01ju: 5,
                    brush_02ju: 5,
                    brush_03ju: 3,
                    "": 1,
                }),
                pos: v2.create(-5, -2),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01ju: 5,
                    brush_02ju: 5,
                    brush_03ju: 3,
                    "": 1,
                }),
                pos: v2.create(2.5, -5),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01ju: 5,
                    brush_02ju: 5,
                    brush_03ju: 3,
                    "": 1,
                }),
                pos: v2.create(-1, -8),
                scale: 1.5,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createGrove_01(overrides: DeepPartial<BuildingDef>, params: {
    grass_color?: number;
    tree_large?: BuildingChildObjType;
    tree_small?: BuildingChildObjType;
    patch?: BuildingChildObjType;
    crate?: BuildingChildObjType;
    specialCrate?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(50, 50)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(8, 8)),
                color: params.grass_color || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(26, -26), v2.create(6, 6)),
                color: params.grass_color || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-26, 26), v2.create(6, 6)),
                color: params.grass_color || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: params.crate || "crate_01",
                pos: v2.create(2.5, 2.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.crate || "crate_01",
                pos: v2.create(-2.5, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(2.5, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(-2.5, 2.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.crate || "crate_01",
                pos: v2.create(24, -24),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(29, -26),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: randomObstacleType({
                    barrel_01: 1,
                    crate_03: 1,
                }),
                pos: v2.create(24.5, -28.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(35, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(38, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(38, -16),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(30, -14),
                scale: 1,
                ori: 0,
            },
            {
                type: params.crate || "crate_01",
                pos: v2.create(-24, 24),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(-29, 26),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: randomObstacleType({
                    barrel_01: 1,
                    crate_03: 1,
                }),
                pos: v2.create(-24.5, 28.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-35, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-38, 26),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(-38, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(-30, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: params.patch || "jungle_patch_01",
                pos: v2.create(35, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.patch || "jungle_patch_01",
                pos: v2.create(27, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.patch || "jungle_patch_01",
                pos: v2.create(-35, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.patch || "jungle_patch_01",
                pos: v2.create(-27, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.patch || "jungle_patch_01",
                pos: v2.create(0, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.patch || "jungle_patch_01",
                pos: v2.create(0, -35),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createGrove_02(overrides: DeepPartial<BuildingDef>, params: {
    groundTintLt?: number;
    groundTintDk?: number;
    tree_large?: BuildingChildObjType;
    tree_small?: BuildingChildObjType;
    specialCrate?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(20, 16)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(8, 15), v2.create(5, 4)),
                color: params.groundTintDk || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-6, -12),
                    v2.create(7, 3),
                ),
                color: params.groundTintDk || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-18, 8), v2.create(3, 4)),
                color: params.groundTintDk || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(16, -8), v2.create(3, 6)),
                color: params.groundTintDk || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(16, 12)),
                color: params.groundTintLt || 0xffc600,
                roughness: 0.1,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    data: { isBright: true },
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(16, 12),
                        ),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-13, 5.5),
                scale: 1.1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(10.5, -5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(7, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "bush_01ju",
                pos: v2.create(-8, -10),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createVillage_01(overrides: DeepPartial<BuildingDef>, params: {
    grass_color?: number;
    path_color?: number;
    specialCrate?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(50, 9)),
            collider.createAabbExtents(v2.create(10, 10), v2.create(2, 7)),
            collider.createAabbExtents(v2.create(0, -10), v2.create(2, 7)),
            collider.createAabbExtents(v2.create(29, -10), v2.create(2, 7)),
            collider.createAabbExtents(v2.create(-30, 25), v2.create(7, 7)),
            collider.createAabbExtents(v2.create(10, 26), v2.create(30, 17)),
            collider.createAabbExtents(v2.create(30, -26), v2.create(20, 17)),
            collider.createAabbExtents(v2.create(-10, -26), v2.create(20, 17)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(50, 7)),
                color: params.path_color || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(10, 10), v2.create(2, 7)),
                color: params.path_color || 0xc7a726,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, -10), v2.create(2, 7)),
                color: params.path_color || 0xc7a726,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(29, -10), v2.create(2, 7)),
                color: params.path_color || 0xc7a726,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-30, 25), v2.create(7, 7)),
                color: params.grass_color || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "barn_01",
                pos: v2.create(10, 25),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_01",
                pos: v2.create(30, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(-10, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(4, -0.75),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: "crate_01",
                pos: v2.create(-32, 28),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-31, 23),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(-27, 28),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(-26.5, 23),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-27, 3),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -4),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createVillage_02(overrides: DeepPartial<BuildingDef>, params: {
    path_color?: number;
    specialCrate?: BuildingChildObjType;
    hut?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createCircle(v2.create(-5, 0), 37),
        ],
        mapGroundPatches: [
            {
                bound: collider.createCircle(v2.create(-5, 0), 26),
                color: params.path_color || 0xc7a726,
                roughness: 0.1,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: params.hut || "village_hut_01",
                pos: v2.create(10, 22),
                scale: 1,
                ori: 0,
            },
            {
                type: params.hut || "village_hut_01",
                pos: v2.create(-10, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: params.hut || "village_hut_01",
                pos: v2.create(10, -21),
                scale: 1,
                ori: 2,
            },
            {
                type: params.hut || "village_hut_01",
                pos: v2.create(-10, -18),
                scale: 1,
                ori: 2,
            },
            {
                type: params.hut || "village_hut_01",
                pos: v2.create(-30, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: params.hut || "village_hut_01",
                pos: v2.create(-29, -10),
                scale: 1,
                ori: 1,
            },
            {
                type: "campfire_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-10, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(-8, -2),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(11, 2),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createAirbase(overrides: DeepPartial<BuildingDef>, params: {
    concreteColor?: number;
    paintColor?: number;
    hanger?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(20, 0), v2.create(190, 40)),
            collider.createAabbExtents(v2.create(-60, -58), v2.create(110, 55)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(170, 30)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-60, -58), v2.create(100, 50)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.1,
                offsetDist: 0.5,
            },
            //paint
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(150, 0.5)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, 0), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, 5), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, 10), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, 15), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, 20), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, 25), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, -5), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, -10), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, -15), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, -20), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(160, -25), v2.create(7, 1)),
                color: params.paintColor || 0xffffff,
                roughness: 0,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                { type: "grass", collision: [] },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(170, 30)),
                        collider.createAabbExtents(v2.create(-60, -58), v2.create(80, 30)),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: params.hanger || "hanger_01",
                pos: v2.create(-115, -70),
                scale: 1,
                ori: 2,
            },
            {
                type: params.hanger || "hanger_01",
                pos: v2.create(-40, -70),
                scale: 1,
                ori: 2,
            },
            {
                type: "bunker_structure_13",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createArmyBase(overrides: DeepPartial<BuildingDef>, params: {
    groundTintDk?: number;
    tree?: BuildingChildObjType;
    barracks?: BuildingChildObjType;
    pillbox?: BuildingChildObjType;
    redHouse?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(-24, -1), v2.create(44, 50)),
            collider.createAabbExtents(v2.create(54, 0), v2.create(35, 41)),
            collider.createAabbExtents(v2.create(100, 0), v2.create(10, 30)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(30, -2), v2.create(15, 20)),
                color: params.groundTintDk || 0x5D3A10,
                roughness: 0.2,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-10, 20), v2.create(15, 15)),
                color: params.groundTintDk || 0x5D3A10,
                roughness: 0.2,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-20, 7), v2.create(50, 5)),
                color: params.groundTintDk || 0x5D3A10,
                roughness: 0.1,
                offsetDist: 1,
            },
        ],
        floor: {
            surfaces: [
                { type: "grass", collision: [] },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        occupiedEmitters: [
            // {
            //     type: "campfire_smoke",
            //     pos: v2.create(-10, 20),
            //     rot: 0,
            //     scale: 1,
            //     layer: 0,
            //     parentToCeiling: false,
            // },
        ],
        healRegions: [
            // {
            //     collision: collider.createCircle(v2.create(-10, 20), 10),
            //     healRate: 2,
            // },
        ],
        mapObjects: [
            {
                type: params.barracks || "barracks_02",
                pos: v2.create(-50, -12),
                scale: 1,
                ori: 2,
            },
            {
                type: params.barracks || "barracks_02",
                pos: v2.create(-10, -12),
                scale: 1,
                ori: 2,
            },
            {
                type: params.pillbox || "pillbox_structure_02ju",
                pos: v2.create(60, 0),
                scale: 1,
                ori: 3,
            },
            {
                type: params.redHouse || "house_red_03",
                pos: v2.create(-50, 30),
                scale: 1,
                ori: 3,
            },
            {
                type: "campfire_01",
                pos: v2.create(-10, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-13, 28),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-17, 17),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(14, 30),
                scale: 1,
                ori: 3,
            },
            {
                type: "sandbags_01",
                pos: v2.create(5, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-12, 44),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-14, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-26, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_27",
                pos: v2.create(-28, 25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(-30.5, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-32.5, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-30.5, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-33, -12),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: "crate_04",
                pos: v2.create(-32, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-55.5, 11),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-40, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-44, 12),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree || "tree_08ju",
                pos: v2.create(-29, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-30, 43),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-21, 42),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08ju_large",
                pos: v2.create(12, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(7, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(8, 17),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(12, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(0, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(15.5, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(7, -12),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_06",
                pos: v2.create(7, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_27",
                pos: v2.create(20, -8),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createHanger(overrides: DeepPartial<BuildingDef>, params: {
    concrete_color?: number;
    specialCrate?: BuildingChildObjType;
    meteorCrate?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, color: 0x5e5e5e },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(40, 40)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(31, 28)),
                color: params.concrete_color || 0x3a3a3a,
                roughness: 0,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [
                {
                    sprite: "map-building-hanger-floor-01.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { 
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(31, 28),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, -31),
                        v2.create(31, 3),
                    ),
                },
            ],
            imgs: [
                {
                    sprite: "map-building-hanger-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ], 
        },
        mapObjects: [
            {
                type: "metal_wall_ext_43",
                pos: v2.create(9.75, 27.55),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_23",
                pos: v2.create(-19.65, 27.55),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_43",
                pos: v2.create(-30.75, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(-30.75, -21.65),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_43",
                pos: v2.create(30.75, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(30.75, -21.65),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(0, -0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(27.5, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(27.5, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(20, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(18, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(23, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(26, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(10, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(2.5, 24.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(7, 24.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(12, 24.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: params.meteorCrate || "airdrop_crate_01",
                pos: v2.create(27.5, 24.5),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: "crate_06",
                pos: v2.create(23, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(27, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-27.5, 24.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-22, 24.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-19, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_machete_green",
                pos: v2.create(-19, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(-28.5, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(-28.5, -5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_25",
                pos: v2.create(-28.5, -9),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(-18, -10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-16, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(-7, -11),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: "crate_04",
                pos: v2.create(-20, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-15, -18),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-26, -18),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-20, -15),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLandingSite(overrides: DeepPartial<BuildingDef>, params: {
    specialCrate?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: false },
        terrain: {
            beach: true,
            grass: true,
            waterEdge: {
                dir: v2.create(-1, 0),
                distMin: 72,
                distMax: 72,
            },
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(20, 30)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(20, 30)),
                color: 0x885820,
                roughness: 0.25,
                offsetDist: 2,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { 
            zoomRegions: [],
            imgs: [], 
        },
        mapObjects: [
            {
                type: "loot_tier_guns",
                pos: v2.create(0, -0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(15, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(9, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(3.5, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(3.5, 20),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: "barrel_01",
                pos: v2.create(-5, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-4, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-10, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-7, -15),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, -15),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(5, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(4, -12),
                scale: 1,
                ori: 0,
                inheritOri: false
            },
            {
                type: "barrel_01",
                pos: v2.create(1, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-2, -23),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createHouseRed3(
    overrides: DeepPartial<BuildingDef>,
    params: {
        house_column_1?: BuildingChildObjType;
        house_wall_int_4?: BuildingChildObjType;
        house_wall_int_5?: BuildingChildObjType;
        house_wall_int_11?: BuildingChildObjType;
        house_wall_int_14?: BuildingChildObjType;
        stand?: BuildingChildObjType;
        porch_01?: BuildingChildObjType;
        plant?: BuildingChildObjType;
        plant_pos?: Vec2;
        plant_loot?: BuildingChildObjType;
        bunker?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, color: 0x470f0f, scale: 1 },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, -1), v2.create(19, 18.5)),
        ],
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "house",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(14.5, 13)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-house-floor-02.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-bunker-harpsichord-floor-02.img",
                    pos: v2.create(-10.5, 0.5),
                    scale: 0.5,
                    rot: 3,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(10, 14.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(0, -14.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(2.6, -14.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(5.2, -14.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(7.8, -14.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(0, -16.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(2.6, -16.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(5.2, -16.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(7.8, -16.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14.5, 13),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(16.5, 15),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 2.75,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [
                {
                    sprite: "map-building-house-ceiling.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xcfcfcf,
                    rot: 2,
                },
            ],
        },
        mapObjects: [
            {
                type: "brick_wall_ext_5",
                pos: v2.create(-12.5, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_01",
                pos: v2.create(-8.5, 13.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "brick_wall_ext_15",
                pos: v2.create(0.5, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "brick_wall_ext_3",
                pos: v2.create(13.5, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_01",
                pos: v2.create(12, 13.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "brick_wall_ext_5",
                pos: v2.create(-14.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "brick_wall_ext_10",
                pos: v2.create(-14.5, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "brick_wall_ext_4",
                pos: v2.create(-14.5, -10.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(-14.75, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(-14.75, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "brick_wall_ext_5",
                pos: v2.create(-12.5, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "brick_wall_ext_5",
                pos: v2.create(-4.5, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "brick_wall_ext_13",
                pos: v2.create(8.5, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_01",
                pos: v2.create(-8.5, -13.25),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_door_01",
                pos: v2.create(-2, -13.25),
                scale: 1,
                ori: 3,
            },
            {
                type: "brick_wall_ext_8",
                pos: v2.create(14.5, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "brick_wall_ext_9",
                pos: v2.create(14.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "brick_wall_ext_2",
                pos: v2.create(14.5, -11.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(14.75, -9),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_window_01",
                pos: v2.create(14.75, 3),
                scale: 1,
                ori: 2,
            },
            {
                type: params.house_wall_int_5 || "house_wall_int_5",
                pos: v2.create(-0.5, 10),
                scale: 1,
                ori: 0,
            },
            // {
            //     type: params.house_wall_int_14 || "house_wall_int_14",
            //     pos: v2.create(-7, 3),
            //     scale: 1,
            //     ori: 1,
            // },
            {
                type: "house_wall_int_7",
                pos: v2.create(-3.5, 3),
                scale: 1,
                ori: 1,
            },
            // {
            //     type: params.house_wall_int_11 || "house_wall_int_11",
            //     pos: v2.create(-8.5, -2),
            //     scale: 1,
            //     ori: 1,
            // },
            {
                type: "house_wall_int_4",
                pos: v2.create(-5, -2),
                scale: 1,
                ori: 1,
            },
            {
                type: params.house_wall_int_4 || "house_wall_int_4",
                pos: v2.create(12, 1),
                scale: 1,
                ori: 1,
            },
            {
                type: params.house_wall_int_4 || "house_wall_int_4",
                pos: v2.create(12, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_01",
                pos: v2.create(-0.5, 3.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(-3.5, -1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.house_column_1 || "house_column_1",
                pos: v2.create(4, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "bunker_structure_13",
                pos: v2.create(-10.5, 0.5),
                scale: 1,
                ori: 0,
            },
            // {
            //     type: randomObstacleType({ toilet_01: 5, toilet_02: 1 }),
            //     pos: v2.create(-11.75, 0.5),
            //     scale: 1,
            //     ori: 1,
            // },
            {
                type: params.stand || "",
                pos: v2.create(-12.5, 11),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ drawers_01: 7, drawers_02: 1 }),
                pos: v2.create(-3.75, 11),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ bookshelf_01: 7, bookshelf_02: 1 }),
                pos: v2.create(13, -3),
                scale: 1,
                ori: 3,
            },
            {
                type: "table_03",
                pos: v2.create(-8.5, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "oven_01",
                pos: v2.create(-12.25, -11),
                scale: 1,
                ori: 2,
            },
            {
                type: "refrigerator_01",
                pos: v2.create(-4.5, -11),
                scale: 1,
                ori: 2,
            },
            {
                type: params.plant || "bush_02",
                pos: params.plant_pos || v2.create(2, 10.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: params.porch_01 || "",
                pos: v2.create(-4.5, -15.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: params.porch_01 || "",
                pos: v2.create(5.75, 15.5),
                scale: 0.9,
                ori: 2,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(0, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.plant_loot || "",
                pos: v2.create(4.25, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.plant_loot || "",
                pos: v2.create(3.75, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.plant_loot || "",
                pos: v2.create(4, 8.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "grill_01",
                pos: v2.create(6, -15.25),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createVillageHut(
    overrides: DeepPartial<BuildingDef>,
    params: {
        specialLoot?: BuildingChildObjType;
        ceilingImg?: string;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(7, 7),
                    ),
                    color: 0xe7a847,
                },
            ],
        },
        terrain: {
            grass: true,
            beach: false,
        },
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(7, 7)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-hut-floor-01.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(v2.create(0, 0), v2.create(6, 6)),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: params.ceilingImg || "map-building-hut-ceiling-01.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            destroy: {
                wallCount: 2,
                particle: "hutBreak",
                particleCount: 25,
                residue: "map-hut-res-01.img",
            },
        },
        mapObjects: [
            {
                type: "hut_wall_int_4",
                pos: v2.create(-4, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_4",
                pos: v2.create(4, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_5",
                pos: v2.create(-6.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_window_open_01",
                pos: v2.create(-6.75, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_6",
                pos: v2.create(-6.5, -4),
                scale: 1,
                ori: 0,
            },
            {
                type: "hut_wall_int_12",
                pos: v2.create(0, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "hut_wall_int_14",
                pos: v2.create(6.5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(2, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ pot_01: 2, "": 1 }),
                pos: v2.create(4.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ pot_01: 2, "": 1 }),
                pos: v2.create(4.5, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ pot_01: 2, "": 1 }),
                pos: v2.create(-4.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ pot_01: 2, "": 1 }),
                pos: v2.create(-4.5, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialLoot || "pot_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createJungleLakePatch(overrides: DeepPartial<BuildingDef>, params: {
    grass_color?: number;
    tree_large?: BuildingChildObjType;
    tree_small?: BuildingChildObjType;
    specialCrate?: BuildingChildObjType;
    bridge?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(18, 18)),
            //collider.createAabbExtents(v2.create(0, -28), v2.create(6, 15)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            // {
            //     type: params.bridge || "bridge_md_structure_01",
            //     pos: v2.create(0, -28),
            //     scale: 1,
            //     ori: 1,
            // },
            {
                type: params.specialCrate || "crate_27",
                pos: v2.create(-3, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(2, 1),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-3, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(1, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(8, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_small || "tree_08ju",
                pos: v2.create(9, -4),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-9, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree_large || "tree_08ju_large",
                pos: v2.create(-2, 9),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createTeaPavilion(overrides: DeepPartial<BuildingDef>, params: {
    left_loot?: BuildingChildObjType;
    right_loot?: BuildingChildObjType;
    center_loot?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(9, 9),
                    ),
                    color: 0xa11210,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(3.5, 3.5),
                    ),
                    color: 0xff3e3b,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, -10.15),
                        v2.create(2, 1.5),
                    ),
                    color: 0x70390b,
                },
            ],
        },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(11, 11)),
            collider.createAabbExtents(v2.create(0, -20), v2.create(4, 12)),
        ],
        ori: 0,
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(9, 9)),
                        collider.createAabbExtents(
                            v2.create(0, -10.15),
                            v2.create(2, 1.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-pavilion-floor-01.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-teahouse-floor-02.img",
                    pos: v2.create(0, -10.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(v2.create(0, 0), v2.create(7, 7)),
                    zoomOut: collider.createAabbExtents(v2.create(0, 0), v2.create(9, 9)),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: "map-building-pavilion-ceiling-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            destroy: {
                wallCount: 3,
                particle: "teapavilionBreak",
                particleCount: 15,
                residue: "map-building-pavilion-res-01.img",
            },
        },
        mapObjects: [
            {
                type: "teahouse_wall_int_12",
                pos: v2.create(0, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_13",
                pos: v2.create(6.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_wall_int_13",
                pos: v2.create(-6.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_wall_int_5",
                pos: v2.create(-4.5, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_5",
                pos: v2.create(4.5, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_door_01",
                pos: v2.create(-2, -6.5),
                scale: 1,
                ori: 3,
            },
            {
                type: params.left_loot || "pot_03",
                pos: v2.create(4.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.right_loot || "pot_03",
                pos: v2.create(-4.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.center_loot || "loot_tier_airdrop_armor",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createTeaPavilionSpring(overrides: DeepPartial<BuildingDef>, params: { //unused
    //left_loot?: BuildingChildObjType;
    // right_loot?: BuildingChildObjType;
    center_loot?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(9, 9),
                    ),
                    color: 0xa11210,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(3.5, 3.5),
                    ),
                    color: 0xff3e3b,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, -10.15),
                        v2.create(2, 1.5),
                    ),
                    color: 0x70390b,
                },
            ],
        },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(30, 30)), //11,11
            collider.createAabbExtents(v2.create(0, -20), v2.create(4, 12)),
        ],
        ori: 0,
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(9, 9)),
                        collider.createAabbExtents(
                            v2.create(0, -10.15),
                            v2.create(2, 1.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-pavilion-floor-03.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-teahouse-floor-02.img",
                    pos: v2.create(2.2, -22.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-teahouse-floor-02.img",
                    pos: v2.create(-1.80, -22.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(v2.create(0, 0), v2.create(16, 16)), //7,7
                    zoomOut: collider.createAabbExtents(v2.create(0, 0), v2.create(18, 18)), //9,9
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: "map-building-pavilion-ceiling-02.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            destroy: {
                wallCount: 3,
                particle: "teapavilionBreak",
                particleCount: 15,
                residue: "map-building-pavilion-res-01.img",
            },
        },
        mapObjects: [
            { //large walls - right wall bottom
                type: "teahouse_wall_int_13",
                pos: v2.create(19.1, -5.5),
                scale: 1,
                ori: 0,
            },
            {//left wall bottom
                type: "teahouse_wall_int_13",
                pos: v2.create(-19.1, -5.5),
                scale: 1,
                ori: 0,
            },
            {//windows on sides
                type: "teahouse_window_open_01",
                pos: v2.create(-19.45, 2.45),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_window_open_01",
                pos: v2.create(19.45, 2.45),
                scale: 1,
                ori: 0,
            },
            {//right wall top
                type: "teahouse_wall_int_13",
                pos: v2.create(19.1, 10.5),
                scale: 1,
                ori: 0,
            },
            {//left wall top
                type: "teahouse_wall_int_13",
                pos: v2.create(-19.1, 10.5),
                scale: 1,
                ori: 0,
            },
            {//top walls
                type: "teahouse_wall_int_12",
                pos: v2.create(-12.76, 16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_12",
                pos: v2.create(12.76, 16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_7",
                pos: v2.create(0, 16.5),
                scale: 1,
                ori: 1,
            },
            {//windows on top
                type: "teahouse_window_open_01",
                pos: v2.create(-5.10, 16.80),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_window_open_01",
                pos: v2.create(5.10, 16.80),
                scale: 1,
                ori: 1,
            },
            {//large entrance walls - right
                type: "teahouse_wall_int_12",
                pos: v2.create(13.6, -12.5),
                scale: 1,
                ori: 1,
            },
            {//left
                type: "teahouse_wall_int_12",
                pos: v2.create(-13.6, -12.5),
                scale: 1,
                ori: 1,
            },
            {//doors
                type: "teahouse_door_01",//left
                pos: v2.create(-4.0, -12.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "teahouse_door_01",//right
                pos: v2.create(4.00, -12.5),
                scale: 1,
                ori: 1,
            },
            // {
            //     type: params.left_loot || "pot_03",
            //     pos: v2.create(4.5, 4.5),
            //     scale: 1,
            //     ori: 0,
            // },
            // {
            //     type: params.right_loot || "pot_03",
            //     pos: v2.create(-4.5, 4.5),
            //     scale: 1,
            //     ori: 0,
            // },
            {
                type: params.center_loot || "loot_tier_airdrop_armor",
                pos: v2.create(0, 2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "case_06",
                pos: v2.create(-12, 10.0),
                scale: 1,
                ori: 1,
            },
            {
                type: "case_06",
                pos: v2.create(12, 10.0),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ gun_mount_09: 1, gun_mount_08: 3 }),
                pos: v2.create(-17.75, -7.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ gun_mount_09: 1, gun_mount_08: 3 }),
                pos: v2.create(17.75, -7.5),
                scale: 1,
                ori: 3,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createTeahouseComplexSpring(
    overrides: DeepPartial<BuildingDef>,
    params: { 
        ceilingImgs?: BuildingDef["ceiling"]["imgs"] 
        center_loot?: BuildingChildObjType;
        left_loot?: BuildingChildObjType;
        right_loot?: BuildingChildObjType;},
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14, 9),
                    ),
                    color: 0x465164,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(7.5, 3.75),
                    ),
                    color: 0x586881,
                },
                {//entrance
                    collider: collider.createAabbExtents(
                        v2.create(0.25, 10.15), //-9, 10.15
                        v2.create(2.5, 1.5), //2, 1.5
                    ),
                    color: 0x70390b,
                },
            ],
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(2, 0), v2.create(42, 42)),
        ],
        terrain: { grass: true, beach: false },
        floor: {
            surfaces: [
                {
                    type: "shack",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(14, 9)),
                        collider.createAabbExtents(
                            v2.create(9, -10.15),
                            v2.create(2, 1.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(-9, 10.15),
                            v2.create(2, 1.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-teahouse-floor-03.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-teahouse-floor-02.img",
                    pos: v2.create(0, 10.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(v2.create(0, 0), v2.create(12, 7)),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14, 9),
                    ),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: "map-building-teahouse-ceiling-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                ...(params.ceilingImgs || []),
            ],
            destroy: {
                wallCount: 4,
                particle: "teahouseBreak",
                particleCount: 25,
                residue: "map-building-teahouse-res-01.img",
            },
        },
        mapObjects: [
            {
                type: "teahouse_window_open_01",//left window
                pos: v2.create(-11.75, 1.5), //-6.5, -6.75
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_wall_int_7",
                pos: v2.create(-11.5, -3.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_wall_int_4",
                pos: v2.create(-11.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_window_open_01", //right window
                pos: v2.create(11.75, 1.5), //11.75, 1.5
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_wall_int_7",
                pos: v2.create(11.5, -3.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_wall_int_4",
                pos: v2.create(11.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "teahouse_door_01",
                pos: v2.create(2.0, 6.5), //-7, 6.5
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_5",
                pos: v2.create(8.68, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_5",
                pos: v2.create(4.26, 6.5),
                scale: 1,
                ori: 1,
            },
            // {
            //     type: "teahouse_wall_int_7",
            //     pos: v2.create(7.6, 6.5),
            //     scale: 1,
            //     ori: 1,
            // },
            {
                type: "teahouse_wall_int_5",
                pos: v2.create(-8.68, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_5",
                pos: v2.create(-4.26, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_18",
                pos: v2.create(2, -6.5), //2, 6.5
                scale: 1,
                ori: 1,
            },
            {
                type: "teahouse_wall_int_4",
                pos: v2.create(-9.0, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "pot_03",
                pos: v2.create(9.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pot_03",
                pos: v2.create(-9.5, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.left_loot || "pot_03",
                pos: v2.create(9.5, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.right_loot || "pot_03",
                pos: v2.create(-9.5, -4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "case_06_king_su",
                pos: v2.create(8.7, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "case_06_king_su",
                pos: v2.create(-8.7, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ gun_mount_09: 1, gun_mount_08: 3 }),
                pos: v2.create(0, -5.2),
                scale: 1,
                ori: 2,
            },
            {
                type: params.center_loot || "loot_tier_airdrop_armor",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {//outside below
                type: "tree_07sp",
                pos: v2.create(25, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(23, 8),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(20, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(23, -8),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(20, -16),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-25, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-23, 8),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-20, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-23, -8),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-20, -16),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(0, 25),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(8, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(16, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-8, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-16, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(0, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(8, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(16, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-8, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_07sp",
                pos: v2.create(-16, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_02",
                pos: v2.create(20, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_02",
                pos: v2.create(-20, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_02",
                pos: v2.create(0, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_02",
                pos: v2.create(0, -20),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createWorkshop(
    overrides: DeepPartial<BuildingDef>,
    params: {
        floor_loot?: BuildingChildObjType;
        left_loot?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    // main room
                    collider: collider.createAabbExtents(
                        v2.create(8, 0),
                        v2.create(16.5, 20.5),
                    ),
                    color: 0x11402b,
                },
                {
                    // entrance 1
                    collider: collider.createAabbExtents(
                        v2.create(8.5, 23.5),
                        v2.create(12, 3),
                    ),
                    color: 0x999999,
                },
                {
                    // entrance 2
                    collider: collider.createAabbExtents(
                        v2.create(8.5, -23.5),
                        v2.create(12, 3),
                    ),
                    color: 0x999999,
                },
                {
                    // secondary room
                    collider: collider.createAabbExtents(
                        v2.create(-17, 4.5),
                        v2.create(8.5, 16),
                    ),
                    color: 0x523927,
                },
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(2, 0), v2.create(32.5, 32.5)),
        ],
        floor: {
            surfaces: [
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(8, 0),
                            v2.create(15.5, 20.5),
                        ),
                    ],
                },
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(8.5, 23.5),
                            v2.create(12, 3),
                        ),
                    ],
                },
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(8.5, -23.5),
                            v2.create(12, 3),
                        ),
                    ],
                },
                {
                    type: "house",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(-16, 4.5),
                            v2.create(8.5, 15),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-workshop-floor-01.img",
                    pos: v2.create(8, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-workshop-floor-02.img",
                    pos: v2.create(-17, 4.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(8, 0),
                        v2.create(16, 20),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(8, 0),
                        v2.create(11.5, 26.5),
                    ),
                },
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-16.5, 4.5),
                        v2.create(8.5, 15.5),
                    ),
                },
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
                {
                    sprite: "map-building-workshop-ceiling-02.img",
                    pos: v2.create(-16.5, 4.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-workshop-ceiling-01.img",
                    pos: v2.create(8, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            {
                type: "workshop_wall_right",
                pos: v2.create(24, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "workshop_wall_edge",
                pos: v2.create(20.5, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_edge",
                pos: v2.create(-4.5, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_edge",
                pos: v2.create(20.5, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_edge",
                pos: v2.create(-4.5, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_mid_1",
                pos: v2.create(-8, -12.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "workshop_wall_mid_2",
                pos: v2.create(-8, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "workshop_wall_mid_3",
                pos: v2.create(-8, 18.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "workshop_wall_bot",
                pos: v2.create(-16.75, -11),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_room_1",
                pos: v2.create(-12.25, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_room_2",
                pos: v2.create(-22.75, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_room_3",
                pos: v2.create(-21, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_room_4",
                pos: v2.create(-10.75, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "workshop_wall_left",
                pos: v2.create(-25, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_01",
                pos: v2.create(-8, -5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(-16.5, 9),
                scale: 1,
                ori: 1,
            },
            {
                type: "club_window_01",
                pos: v2.create(-7.75, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(-15, 20.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-5.25, -11),
                scale: 1,
                ori: 0,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-20.5, 17.75),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ bookshelf_01: 6, bookshelf_02: 1 }),
                pos: v2.create(-12.5, 11),
                scale: 1,
                ori: 0,
            },
            {
                type: "chest_02",
                pos: v2.create(13, 0.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "couch_01",
                pos: v2.create(-10.5, 3.5),
                scale: 1,
                ori: 3,
            },

            {
                type: "crate_01",
                pos: v2.create(21, -11.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "crate_01",
                pos: v2.create(-4.75, -15.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "crate_03",
                pos: v2.create(-5.5, 1.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_04",
                pos: v2.create(20.5, 16.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(13, 6),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_06",
                pos: v2.create(8, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_19",
                pos: v2.create(19.25, -16.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "decal_web_01",
                pos: v2.create(-5.25, -17.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "fire_ext_01",
                pos: v2.create(-9, -8.25),
                scale: 1,
                ori: 2,
            },
            {
                type: "gun_mount_07",
                pos: v2.create(-23.75, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: params.floor_loot || "",
                pos: v2.create(2, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: params.left_loot || "",
                pos: v2.create(-17, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "oven_01",
                pos: v2.create(-23, -4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "refrigerator_01",
                pos: v2.create(-23, -8.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "safe_01",
                pos: v2.create(-12, 17.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "screen_01",
                pos: v2.create(-23.5, 3.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "table_01",
                pos: v2.create(-14.5, 2.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "table_04",
                pos: v2.create(20.5, 8.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "woodpile_01",
                pos: v2.create(13, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_02",
                pos: v2.create(8, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_03",
                pos: v2.create(-5.25, 7.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_03",
                pos: v2.create(-1.5, 5.5),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createWorkshopComplex(overrides: DeepPartial<BuildingDef>): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(2, 0), v2.create(35, 35)),
        ],
        // mapGroundPatches: [],
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: overrides.type || "workshop_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-16, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: "container_02",
                pos: v2.create(28.5, 5),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_01",
                pos: v2.create(22, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(-23, -15.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "woodpile_03",
                pos: v2.create(-23, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_03",
                pos: v2.create(26.75, -10.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_03",
                pos: v2.create(30.5, -7.75),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createBarracks_01(
    overrides: DeepPartial<BuildingDef>,
    params: {
        lootTier?: BuildingChildObjType;
        decoration_01?: BuildingChildObjType;
        skin?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, color: 0x2F2F2F, scale: 1 },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, -1), v2.create(17, 15)),
        ],
        floor: {
            surfaces: [
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(15, 12),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-barracks-floor-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(0, -13),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14.5, 11.5),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(14.5, 11.5),
                    ),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: "map-building-barracks-ceiling-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            {
                type: "metal_wall_ext_12_5",
                pos: v2.create(7.75, 11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_12_5",
                pos: v2.create(-7.75, 11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(8.5, -11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(-8.5, -11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_23",
                pos: v2.create(-14.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_23",
                pos: v2.create(14.5, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(-2, -12),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_window_01",
                pos: v2.create(0, 11.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "police_wall_int_8",
                pos: v2.create(10, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    toilet_03: 4,
                    toilet_04: 1,
                }),
                pos: v2.create(12.5, 9),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_door_02",
                pos: v2.create(6.5, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, 4.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, -1),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, -6.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, -1),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ bookshelf_01: 2, bookshelf_02: 1, }),
                pos: v2.create(-10.5, 1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ bookshelf_01: 2, bookshelf_02: 1, }),
                pos: v2.create(-10.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "table_01",
                pos: v2.create(-10.5, 5.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-4.5, 8.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.skin || "loot_tier_outfits",
                pos: v2.create(0, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(0, -1),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-5, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(5, -14),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createBarracks_02(
    overrides: DeepPartial<BuildingDef>,
    params: {
        lootTier?: BuildingChildObjType;
        skin?: BuildingChildObjType;
        crate?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, color: 0x2F2F2F, scale: 1 },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 10), v2.create(17, 28)),
        ],
        floor: {
            surfaces: [
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 11.5),
                            v2.create(14.5, 23),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-barracks-floor-02.img",
                    pos: v2.create(0, 11.45),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-porch-01.img",
                    pos: v2.create(0, -13),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 11.5),
                        v2.create(14.5, 23),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, 11.5),
                        v2.create(14.5, 23),
                    ),
                },
            ],
            vision: { width: 4 },
            imgs: [
                {
                    sprite: "map-building-barracks-ceiling-02.img",
                    pos: v2.create(0, 11.45),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            {
                type: "metal_wall_ext_12_5",
                pos: v2.create(7.75, 34.4),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_12_5",
                pos: v2.create(-7.75, 34.4),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(8.5, -11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_13",
                pos: v2.create(-8.5, -11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_43",
                pos: v2.create(-14.5, 10.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_43",
                pos: v2.create(14.5, 10.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_3",
                pos: v2.create(-14.5, 33.4),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_3",
                pos: v2.create(14.5, 33.4),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_01",
                pos: v2.create(-2, -12),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_window_01",
                pos: v2.create(0, 34.65),
                scale: 1,
                ori: 1,
            },
            {
                type: "police_wall_int_8",
                pos: v2.create(10, 29.25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    toilet_03: 4,
                    toilet_04: 1,
                }),
                pos: v2.create(12.5, 31.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_door_02",
                pos: v2.create(6.5, 33.85),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(11.5, 26.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-8, 29),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(-11.75, 29),
                scale: 1,
                ori: 3,
            },
            {
                type: "chair_01",
                pos: v2.create(-4.25, 29),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, 21),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, 15.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, 10),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, 4.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, -1),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(10.5, -6.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, 21),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, 15.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, -1),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-10.5, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(0, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: params.crate || "crate_08",
                pos: v2.create(0, 10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(0, -1),
                scale: 1,
                ori: 0,
            },
            {
                type: params.skin || "loot_tier_outfits",
                pos: v2.create(0, 29),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createFactionBase(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintGp?: number;
        factionCrate?: BuildingChildObjType;
        lootTier?: BuildingChildObjType;
        tree?: BuildingChildObjType;
        decoration_01?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(21, 15),
                    ),
                    color: 0x4A4A4A,
                },
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(30, 25)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(30, 25)),
                color: params.groundTintGp || 0x5b5a0b,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(21, 15),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-faction-base-floor.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [],
            vision: { dist: 8, width: 5 },
            imgs: [],
        },
        mapObjects: [
            {
                type: "faction_base_wall_01",
                pos: v2.create(-0.25, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "faction_base_wall_01",
                pos: v2.create(16, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "faction_base_wall_01",
                pos: v2.create(-16, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "faction_base_wall_01",
                pos: v2.create(-0.25, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "faction_base_wall_01",
                pos: v2.create(16, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "faction_base_wall_01",
                pos: v2.create(-16, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "faction_base_wall_02",
                pos: v2.create(18.4, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "faction_base_wall_02",
                pos: v2.create(-18.4, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.factionCrate || "crate_02",
                pos: v2.create(13.8, 8.65),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.factionCrate || "crate_02",
                pos: v2.create(13.8, -8.65),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.factionCrate || "crate_02",
                pos: v2.create(-13.8, 8.65),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.factionCrate || "crate_02",
                pos: v2.create(-13.8, -8.65),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(13.8, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(-13.8, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "sandbags_02",
                pos: v2.create(9.5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-9.5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(8, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(8, -8),
                scale: 1,
                ori: 0,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(-8, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: params.lootTier || "loot_tier_1",
                pos: v2.create(-8, -8),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(1.5, 1.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(1.5, -1.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(-1.5, 1.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(-1.5, -1.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_04",
                pos: v2.create(0, 5.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_04",
                pos: v2.create(0, -5.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(14, 4),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-14, -4),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(17, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(27, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, 19),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(4.5, 21),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-4.5, 21),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    barrel_01: 1,
                    "": 1, 
                }),
                pos: v2.create(-10, 21),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    barrel_01: 1,
                    "": 1, 
                }),
                pos: v2.create(15, 17),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, -19),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(4.5, -21),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-4.5, -21),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    barrel_01: 1,
                    "": 1, 
                }),
                pos: v2.create(-10, -21),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    barrel_01: 1,
                    "": 1, 
                }),
                pos: v2.create(-19, -17),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-24, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_06",
                pos: v2.create(-23.25, -1),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-23.25, -5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_26",
                pos: v2.create(-23.25, -10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_06",
                pos: v2.create(22.5, 3),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(22.5, -1.5),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createPillbox_01(
    overrides: DeepPartial<BuildingDef>,
    params: {
        decoration_01?: BuildingChildObjType;
        skin?: BuildingChildObjType;
        perk?: BuildingChildObjType;
        bunkerCrate?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {//big piece
                    collider: collider.createAabbExtents( v2.create(0.15, -0.5),v2.create(38.85, 18.75), ),
                    color: 0x3b3b3b,
                },
                {//small piece
                    collider: collider.createAabbExtents( v2.create(0, 8.5),v2.create(20.75, 15), ),
                    color: 0x575757,
                },
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(2, 0), v2.create(50, 30)),
            collider.createAabbExtents(v2.create(0, 40), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(20, 35), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-20, 35), v2.create(5, 5)),
        ],
        floor: {
            surfaces: [
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents( v2.create(14.5, -21), v2.create(5, 2.25), ),
                    ],
                },
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents( v2.create(-9.6, -0.5), v2.create(28.75, 18.5), ),
                        collider.createAabbExtents( v2.create(0.25, 2.25), v2.create(20.5, 21.0), ),
                    ],
                },
                {
                    type: "tile",
                    collision: [
                        collider.createAabbExtents( v2.create(28.15, -2), v2.create(9, 17), ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-pillbox-floor.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-pillbox-floor-02.img",
                    pos: v2.create(37, -12),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents( v2.create(0, 8.5),v2.create(20.5, 14.75), ),
                    zoom: 36,
                },
                {
                    zoomIn: collider.createAabbExtents( v2.create(0.25, -0.5),v2.create(38.5, 18.5), ),
                },
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
                {
                    sprite: "map-building-pillbox-ceiling.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            {
                type: "pillbox_low_wall",
                pos: v2.create(0.0, 21.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(14.25, 21.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(14.25, 21.40),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(-14.15, 21.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(-14.15, 21.40),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(18.75, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(18.6, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(-18.4, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(-18.6, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_03",
                pos: v2.create(-15.8, -4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "lab_door_01",
                pos: v2.create(-7.25, -4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_04",
                pos: v2.create(5.0, -4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(37, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(36.80, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(-36.5, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_06",
                pos: v2.create(28, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_06",
                pos: v2.create(-28, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_07",
                pos: v2.create(-12.30, -17),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_08",
                pos: v2.create(26.75, -17),
                scale: 1,
                ori: 1,
            },
            {
                type: "lab_door_pillbox",
                pos: v2.create(16.75, -17.0),
                scale: 1,
                ori: 1,
            },
            {
                type: params.bunkerCrate || "crate_08",
                pos: v2.create(-32, 11.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "couch_01",
                pos: v2.create(-25.25, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "screen_01",
                pos: v2.create(-21.25, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-30.75, 7.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-30.75, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-33, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    bookshelf_01: 4,
                    bookshelf_02: 1,
                }),
                pos: v2.create(-33, -6),
                scale: 1,
                ori: 1,
            },
            {
                type: "table_01",
                pos: v2.create(-32, -12.75),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-25, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-27, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-18, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-14.5, -8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    locker_01: 2,
                    locker_03: 1,
                }),
                pos: v2.create(-7, -13.80),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    locker_01: 2,
                    locker_03: 1,
                }),
                pos: v2.create(-2.5, -13.80),
                scale: 1,
                ori: 2,
            },
            {
                type: "locker_01",
                pos: v2.create(2, -13.80),
                scale: 1,
                ori: 2,
            },
            {
                type: "metal_wall_1x15",
                pos: v2.create(-2.5, -14.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(19, -12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(10, -8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(15, -9),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "police_wall_int_10",
                pos: v2.create(25.5, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_02",
                pos: v2.create(25, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(30, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "police_wall_int_5",
                pos: v2.create(32.4, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    toilet_03: 4,
                    toilet_04: 1,
                }),
                pos: v2.create(23, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    toilet_03: 4,
                    toilet_04: 1,
                }),
                pos: v2.create(33.3, 12),
                scale: 1,
                ori: 3,
            },
            {
                type: params.skin || "loot_tier_outfits",
                pos: v2.create(33, 8),
                scale: 1,
                ori: 3,
            },
            {
                type: "sink_01",
                pos: v2.create(33.25, 2),
                scale: 1,
                ori: 3,
            },
            {
                type: "police_wall_int_10",
                pos: v2.create(29.75, -6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(20.75, -6.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_01",
                pos: v2.create(32.25, -3.5),
                scale: 1,
                ori: 3,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(28, -3),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_6",
                pos: v2.create(30.75, -9.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_6",
                pos: v2.create(30.75, -14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_6",
                pos: v2.create(34.25, -12),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(2.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(7.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-2.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-7.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: params.perk || "",
                pos: v2.create(0, 15.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(0, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "locker_01",
                pos: v2.create(-15.35, 12.60),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    locker_01: 3,
                    locker_02: 1,
                }),
                pos: v2.create(-15.35, 8.10),
                scale: 1,
                ori: 1,
            },
            {
                type: "locker_03",
                pos: v2.create(-15.35, 3.60),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_1x15",
                pos: v2.create(-15.75, 8.15),
                scale: 1,
                ori: 0,
            },
            {
                type: "fire_ext_01",
                pos: v2.create(-15.90, -0.95),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(14.25, -0.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "control_panel_06",
                pos: v2.create(7, -1.15),
                scale: 1,
                ori: 2,
            },
            {
                type: "control_panel_07f",
                pos: v2.create(1.75, -0.9),
                scale: 1,
                ori: 2,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "control_panel_06",
                pos: v2.create(-3.5, -1.15),
                scale: 1,
                ori: 2,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(13.75, 17.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-14.75, 17.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_03",
                pos: v2.create(-11.5, 17.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(20, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-20, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(16, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(25, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(5, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(0, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-5, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-10, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-22.5, 20),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createPillbox_01Bunker(
    overrides: DeepPartial<BuildingDef>,
    params: {
        decoration_01?: BuildingChildObjType;
        bunkerCrate?: BuildingChildObjType;
        skinCrate?: BuildingChildObjType;
        milCrate?: BuildingChildObjType;
        lootTier1?: BuildingChildObjType;
        lootTier2?: BuildingChildObjType;
        specialLocker?: BuildingChildObjType;
        melee?: BuildingChildObjType;
        vault?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
        ],
        floor: {
            surfaces: [
                {
                    type: "tile",
                    collision: [
                        collider.createAabbExtents(v2.create(1, 0),v2.create(12, 15),),
                        collider.createAabbExtents(v2.create(-20, -5.5),v2.create(10, 10),),
                        collider.createAabbExtents( v2.create(-13.10, -16.5),v2.create(3.25, 4), ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-pillbox-chamber-floor-01.img",
                    pos: v2.create(0, -3.1),
                    scale: 0.50,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents( v2.create(1, 0),v2.create(12, 15), ),
                },
                {
                    zoomIn: collider.createAabbExtents( v2.create(-20, -5.5),v2.create(10, 10), ),
                },
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
                // {
                //     sprite: "map-bunker-pillbox-chamber-ceiling-01.img",
                //     pos: v2.create(-12, 1),
                //     scale: 0.50,
                //     alpha: 1,
                //     tint: 0xffffff,
                // },
            ],
        },
        mapObjects: [
            {
                type: "metal_wall_ext_43",
                pos: v2.create(10.85, -1),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_23",
                pos: v2.create(1, -13.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_16",
                pos: v2.create(-23.5, -13.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-9.25, -18),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-17, -18),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_7",
                pos: v2.create(-13, -21.35),
                scale: 1,
                ori: 1,
            },
            {
                type: "stone_wall_int_3",
                pos: v2.create(-13.10, -13.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_27",
                pos: v2.create(2, 15.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_27",
                pos: v2.create(-7.25, 11.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_27",
                pos: v2.create(-9.25, 11.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-7.25, -10.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-9.25, -10.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-13.25, 5.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-26.25, 5.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-16.25, 11.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_9",
                pos: v2.create(-23.25, 11.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_19",
                pos: v2.create(-30.25, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "lab_door_pillbox",
                pos: v2.create(-8.30, -6.15),
                scale: 1,
                ori: 0,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(6.75, 12),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(6.75, 6),
                scale: 1,
                ori: 3,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(6.75, 0),
                scale: 1,
                ori: 3,
            },
            {
                type: params.skinCrate || "crate_25",
                pos: v2.create(0.5, 11.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.bunkerCrate || "crate_08",
                pos: v2.create(-3.45, 11.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
                ignoreMapSpawnReplacement: true
            },
            {
                type: "control_panel_02",
                pos: v2.create(-4, 6.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "control_panel_07f",
                pos: v2.create(-4, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: params.melee || "loot_tier_woodaxe",
                pos: v2.create(7, -8),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(8, -4),
                scale: 0.9,
                ori: 0,
                ignoreMapSpawnReplacement: true
            },
            {
                type: params.specialLocker || "locker_02",
                pos: v2.create(6.90, -12.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    locker_01: 3,
                    locker_02: 1,
                    locker_03: 1,
                }),
                pos: v2.create(2.35, -12.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    locker_01: 3,
                    locker_02: 1,
                    locker_03: 1,
                }),
                pos: v2.create(-2.15, -12.5),
                scale: 1,
                ori: 2,
            },
            {//locker wall
                type: "metal_wall_ext_16",
                pos: v2.create(2.25, -12.75),
                scale: 1,
                ori: 1,
            },
            {
                type: params.lootTier2 || "loot_tier_surviv",
                pos: v2.create(-2, -8),
                scale: 1,
                ori: 2,
            },
            { 
                type: params.vault || "pillbox_bunker_vault_01",
                pos: v2.create(-13.15, -16.95),
                scale: 1,
                ori: 0,
            },
            // { //secret room item 1
            //     type: params.hiddenRoom1 || "",
            //     pos: v2.create(-13.10, -15.5),
            //     scale: 1,
            //     ori: 0,
            //     inheritOri: false,
            // },
            // { //secret room item 2
            //     type: params.hiddenRoom2 || "",
            //     pos: v2.create(-13.10, -18.10),
            //     scale: 1,
            //     ori: 0,
            //     inheritOri: false,
            // },
            {
                type: "oven_01",
                pos: v2.create(-12.5, -11.75),
                scale: 1,
                ori: 2,
            },
            {
                type: "oven_01",
                pos: v2.create(-16, -11.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    refrigerator_01: 2,
                    vending_01: 1,
                }),
                pos: v2.create(-19.5, -11.75),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-26.5, -10.75),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true
            },
            {
                type: params.milCrate || "mil_crate_04",
                pos: v2.create(-27, -5),
                scale: 1,
                ori: 1,
                ignoreMapSpawnReplacement: true
            },
            {
                type: "barrel_01",
                pos: v2.create(-27, 2),
                scale: 0.9,
                ori: 0,
                ignoreMapSpawnReplacement: true
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-24, 2),
                scale: 0.9,
                ori: 0,
                ignoreMapSpawnReplacement: true
            },
            {
                type: "table_01",
                pos: v2.create(-13.5, 1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.lootTier1 || "loot_tier_1",
                pos: v2.create(-19.8, -4),
                scale: 1,
                ori: 0,
            },
            // {
            //     type: "house_door_02",
            //     pos: v2.create(-17.75, 4),
            //     scale: 1,
            //     ori: 1,
            // },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createPillbox_01BunkerVault(
    overrides: DeepPartial<BuildingDef>, 
    params: {
        hiddenRoom1?: BuildingChildObjType;
        hiddenRoom2?: BuildingChildObjType;
        hiddenRoomCenter?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: false, color: 0x665a4e, scale: 1 },
        terrain: { grass: true, beach: false },
        zIdx: 2,
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents( v2.create(0, -0.25),v2.create(3.25, 3.50), ),
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-pillbox-vault-ceiling.img",
                    pos: v2.create(0, 0),
                    scale: 0.50,
                    alpha: 1,
                    tint: 0x454545,
                },
            ],
        },
        mapObjects: [
            //vault contents
            {
                type: params.hiddenRoom1 || "",
                pos: v2.create(0, 1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.hiddenRoom2 || "",
                pos: v2.create(0, -1.25),
                scale: 1,
                ori: 0,
            },
            {
                type: params.hiddenRoomCenter || "",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createPillbox_02(
    overrides: DeepPartial<BuildingDef>,
    params: {
        decoration_01?: BuildingChildObjType;
        skin?: BuildingChildObjType;
        tableLoot?: BuildingChildObjType;
        perk?: BuildingChildObjType;
        shotgunCrate?: BuildingChildObjType;
        bunkerCrate?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {//big piece
                    collider: collider.createAabbExtents( v2.create(0.15, -0.5),v2.create(38.85, 18.75), ),
                    color: 0x3b3b3b,
                },
                {//small piece
                    collider: collider.createAabbExtents( v2.create(0, 8.5),v2.create(20.75, 15), ),
                    color: 0x575757,
                },
                {
                    collider: collider.createAabbExtents( v2.create(27.75, -28), v2.create(11.25, 12), ),
                    color: 0x3b3b3b,
                },
                {
                    collider: collider.createAabbExtents( v2.create(-27.55, -28), v2.create(11.10, 12), ),
                    color: 0x3b3b3b,
                },
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, -6), v2.create(41, 36)),
            collider.createAabbExtents(v2.create(0, 40), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(20, 35), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-20, 35), v2.create(5, 5)),
        ],
        floor: {
            surfaces: [
                {
                    type: "warehouse",
                    collision: [
                        collider.createAabbExtents( v2.create(-9.6, -0.5), v2.create(28.75, 18.5), ),
                        collider.createAabbExtents( v2.create(0.25, 2.25), v2.create(20.5, 21.0), ),
                        collider.createAabbExtents( v2.create(-27.55, -28), v2.create(11.10, 12), ),
                    ],
                },
                {
                    type: "tile",
                    collision: [
                        collider.createAabbExtents( v2.create(28.15, -11), v2.create(9, 28), ),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(12.5, -21),
                            v2.create(4.15, 2),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-pillbox-floor-03.img",
                    pos: v2.create(0, -15.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-pillbox-floor-02.img",
                    pos: v2.create(-23.70, -38),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents( v2.create(0, 8.5),v2.create(20.5, 14.75), ),
                    zoom: 36,
                },
                {
                    zoomIn: collider.createAabbExtents( v2.create(0.25, -0.5),v2.create(38.5, 18.5), ),
                },
                {
                    zoomIn: collider.createAabbExtents( v2.create(27.75, -28), v2.create(10.5, 11.5), ),
                },
                {
                    zoomIn: collider.createAabbExtents( v2.create(-27.55, -28), v2.create(10.5, 11.5), ),
                },
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
                {
                    sprite: "map-building-pillbox-ceiling-02.img",
                    pos: v2.create(0, -15.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        mapObjects: [
            {
                type: "pillbox_low_wall",
                pos: v2.create(0.0, 21.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(14.25, 21.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(14.25, 21.45),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(-14.15, 21.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_01",
                pos: v2.create(-14.15, 21.45),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(18.75, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(18.6, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(-18.4, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_02",
                pos: v2.create(-18.6, 8.2),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_03",
                pos: v2.create(-15.8, -4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "lab_door_01",
                pos: v2.create(-7.15, -4.55),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_04",
                pos: v2.create(5.0, -4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(37, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(36.80, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(-36.5, -0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(36.80, -21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(37, -21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(-36.25, -21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_05",
                pos: v2.create(-36.65, -21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_06",
                pos: v2.create(28, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_06",
                pos: v2.create(-28, 16),
                scale: 1,
                ori: 1,
            },
            {//back mid wall
                type: "pillbox_wall_08",
                pos: v2.create(-8, -17),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_08",
                pos: v2.create(2.75, -17),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_08",
                pos: v2.create(-8, -16.8),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_08",
                pos: v2.create(2.75, -16.8),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_08",
                pos: v2.create(26.55, -38),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_04",
                pos: v2.create(18.5, -26.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_04",
                pos: v2.create(18.75, -26.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_08",
                pos: v2.create(-26.25, -38),
                scale: 1,
                ori: 1,
            },
            {
                type: "pillbox_wall_04",
                pos: v2.create(-18.25, -26.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_wall_04",
                pos: v2.create(-18.75, -26.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "lab_door_pillbox",
                pos: v2.create(12.65, -16.75),
                scale: 1,
                ori: 3,
            },
            //left wing area
            {
                type: params.bunkerCrate || "crate_08",
                pos: v2.create(-32, 11.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "couch_01",
                pos: v2.create(-25.25, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "screen_01",
                pos: v2.create(-21.25, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-30.75, 7.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "bed_sm_01",
                pos: v2.create(-30.75, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-33, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    bookshelf_01: 4,
                    bookshelf_02: 1,
                }),
                pos: v2.create(-33, -6),
                scale: 1,
                ori: 1,
            },
            {
                type: "table_01",
                pos: v2.create(-31.75, -12.75),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(-25, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-27, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "police_wall_int_10",
                pos: v2.create(-29.5, -15.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(-20.5, -15.25),
                scale: 1,
                ori: 1,
            },
            {
                type: params.shotgunCrate || "mil_crate_06",
                pos: v2.create(-32.75, -22.5),
                scale: 1,
                ori: 1,
                inheritOri: true,
            },
            {
                type: "control_panel_06",
                pos: v2.create(-31, -17.25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ bookshelf_01: 4, bookshelf_02: 1, }),
                pos: v2.create(-24.25, -24),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "police_wall_int_10",
                pos: v2.create(-27, -31),
                scale: 1,
                ori: 0,
            },
            {
                type: "police_wall_int_3",
                pos: v2.create(-26, -25.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(-20.5, -25.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-31.75, -33.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "crate_04",
                pos: v2.create(-31.75, -28),
                scale: 1,
                ori: 0,
            },
            {//bunker entrance walls
                type: "metal_wall_ext_6",
                pos: v2.create(-26.15, -31.85),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_6",
                pos: v2.create(-21.20, -31.85),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_6",
                pos: v2.create(-23.65, -35.40),
                scale: 1,
                ori: 1,
            },
            //central area
            {
                type: "sandbags_02",
                pos: v2.create(-18, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-14.5, -8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    locker_01: 2,
                    locker_03: 1,
                }),
                pos: v2.create(-7, -13.95),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    locker_01: 2,
                    locker_03: 1,
                }),
                pos: v2.create(-2.5, -13.95),
                scale: 1,
                ori: 2,
            },
            {
                type: "locker_01",
                pos: v2.create(2, -13.95),
                scale: 1,
                ori: 2,
            },
            {
                type: "metal_wall_1x15",
                pos: v2.create(-2.5, -14.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(19, -12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(10, -8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(15, -9),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            //right wing area
            {
                type: "police_wall_int_10",
                pos: v2.create(25.5, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_02",
                pos: v2.create(25, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(30, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "police_wall_int_5",
                pos: v2.create(32.4, 4.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    toilet_03: 4,
                    toilet_04: 1,
                }),
                pos: v2.create(23, 12.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    toilet_03: 4,
                    toilet_04: 1,
                }),
                pos: v2.create(33.3, 12),
                scale: 1,
                ori: 3,
            },
            {
                type: params.skin || "loot_tier_outfits",
                pos: v2.create(33, 8),
                scale: 1,
                ori: 3,
            },
            {
                type: "sink_01",
                pos: v2.create(33.25, 2),
                scale: 1,
                ori: 3,
            },
            {
                type: "police_wall_int_10",
                pos: v2.create(29.75, -6.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(20.75, -6.25),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_01",
                pos: v2.create(32.25, -3.5),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(28, -3),
                scale: 1,
                ori: 1,
            },
            {
                type: "refrigerator_01",
                pos: v2.create(33.25, -8.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "vending_01",
                pos: v2.create(33.25, -12.25),
                scale: 1,
                ori: 3,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(28, -12),
                scale: 1,
                ori: 0,
            },
            {
                type: "table_01",
                pos: v2.create(28, -19),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tableLoot || "loot_tier_surviv",
                pos: v2.create(28, -19),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(31, -19),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(25, -19),
                scale: 1,
                ori: 3,
            },
            {
                type: "table_01",
                pos: v2.create(28, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tableLoot || "loot_tier_surviv",
                pos: v2.create(28, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "chair_01",
                pos: v2.create(31, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: "chair_01",
                pos: v2.create(25, -25),
                scale: 1,
                ori: 3,
            },
            {
                type: "oven_01",
                pos: v2.create(33, -34.5),
                scale: 1,
                ori: 2,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(26.5, -34),
                scale: 1,
                ori: 1,
            },
            {
                type: "oven_01",
                pos: v2.create(29.75, -34.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(23.25, -33.75),
                scale: 1,
                ori: 0,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "barrel_01",
                pos: v2.create(23, -29.5),
                scale: 1,
                ori: 0,
            },
            //main room
            {
                type: "crate_04",
                pos: v2.create(2.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(7.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-2.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-7.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: params.perk || "",
                pos: v2.create(0, 15.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(0, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "locker_01",
                pos: v2.create(-15.35, 12.55),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    locker_01: 3,
                    locker_02: 1,
                }),
                pos: v2.create(-15.35, 8.05),
                scale: 1,
                ori: 1,
            },
            {
                type: "locker_03",
                pos: v2.create(-15.35, 3.55),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_1x15",
                pos: v2.create(-15.75, 8.15),
                scale: 1,
                ori: 0,
            },
            {
                type: "fire_ext_01",
                pos: v2.create(-15.90, -0.95),
                scale: 1,
                ori: 0,
            },
            {
                type: params.bunkerCrate || "crate_08",
                pos: v2.create(14.25, -0.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "control_panel_06",
                pos: v2.create(7, -1),
                scale: 1,
                ori: 2,
            },
            {
                type: "control_panel_07f",
                pos: v2.create(1.75, -0.75),
                scale: 1,
                ori: 2,
                ignoreMapSpawnReplacement: true,
            },
            {
                type: "control_panel_06",
                pos: v2.create(-3.5, -1),
                scale: 1,
                ori: 2,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(13.75, 17.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-14.75, 17.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_03",
                pos: v2.create(-11.5, 17.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            //exterior
            {
                type: "hedgehog_01",
                pos: v2.create(0, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(20, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-20, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(12, -29),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(5, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(15, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-7.5, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-7.5, -28),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-22.5, 20),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createPillboxComplex_01(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
        tree?: BuildingChildObjType;
        pillbox?: BuildingChildObjType;
        loot_tier?: BuildingChildObjType;
        decoration_01?: BuildingChildObjType;
        specialCrate?: BuildingChildObjType;
        cache?: BuildingChildObjType;
        propaneTank?: BuildingChildObjType;
        outhouse?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 2), v2.create(30, 50)), //pillbox building
            collider.createAabbExtents(v2.create(-40, 0), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-35, 20), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-35, -20), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(45, 0), v2.create(20, 35)), //rear area
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(35, 0), v2.create(30, 35)),
                color: params.groundTintLt || 0x576A33,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(38, 17), v2.create(10, 7)),
                color: params.groundTintDk || 0x404F21,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: {
            zoomRegions: [
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
            ],
        },
        mapObjects: [
            {
                type: params.pillbox || "pillbox_structure_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 1,
            },
            {  
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(22.5, -25),
                scale: 1,
                ori: 2,
            },
            {  
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(28.5, -25),
                scale: 1,
                ori: 2,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(30, 3),
                scale: 1.5,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(35, -5),
                scale: 1,
                ori: 3,
            },
            {
                type: "shack_01",
                pos: v2.create(46, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(35, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: params.outhouse || randomObstacleType({ outhouse_01: 5, outhouse_02: 1 }),
                pos: v2.create(33, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(42, 18),
                scale: 1,
                ori: 0,
            },
            {
                type: params.cache || "cache_01",
                pos: v2.create(57, 32),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, 18),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(56, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(52, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier || "loot_tier_1",
                pos: v2.create(53, 19),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(27, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(49, 18),
                scale: 1.5,
                ori: 0,
            },
            {
                type: params.propaneTank || "",
                pos: v2.create(23, 31),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_08",
                pos: v2.create(35, 29),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(40, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(50, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(56, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(61, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_02: 1, tree_09: 2 }),
                pos: v2.create(57, 8),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_09",
                pos: v2.create(61, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(40, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 2, crate_26: 1 }),
                pos: v2.create(45, -25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.propaneTank || "",
                pos: v2.create(44, -29),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(46, -16),
                scale: 1.5,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(52, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, -26),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(57, -12),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(53, -12),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(62, -8),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier || "loot_tier_1",
                pos: v2.create(50, -17),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(42, -13.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(34, -25),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createPillboxComplex_02(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
        tree?: BuildingChildObjType;
        pillbox?: BuildingChildObjType;
        loot_tier?: BuildingChildObjType;
        decoration_01?: BuildingChildObjType;
        specialCrate?: BuildingChildObjType;
        cache?: BuildingChildObjType;
        propaneTank?: BuildingChildObjType;
        outhouse?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(6, 0), v2.create(36, 41)), //pillbox building
            collider.createAabbExtents(v2.create(-40, 0), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-35, 20), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-35, -20), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(45, 0), v2.create(20, 37)), //rear area
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(35, 0), v2.create(30, 37)),
                color: params.groundTintLt || 0x576A33,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(54, -26), v2.create(10, 7)),
                color: params.groundTintDk || 0x404F21,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: {
            zoomRegions: [
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
            ],
        },
        mapObjects: [
            {
                type: "decal_vent_01",
                pos: v2.create(42, -1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "stone_01",
                pos: v2.create(43, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.pillbox || "pillbox_structure_02",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: params.outhouse || randomObstacleType({ outhouse_01: 5, outhouse_02: 1 }),
                pos: v2.create(50, -27),
                scale: 1,
                ori: 2,
            },
            {
                type: "outhouse_01",
                pos: v2.create(59, -25),
                scale: 1,
                ori: 2,
            },
            {
                type: params.cache || "cache_01",
                pos: v2.create(62, -34),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(54, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(50, 28),
                scale: 1,
                ori: 0,
            },
            {
                type: params.propaneTank || "",
                pos: v2.create(44, 22),
                scale: 1,
                ori: 0,
            },
            {
                type: params.decoration_01 || "",
                pos: v2.create(58, 22),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(64, 31),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(47, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_02: 1, tree_09: 2 }),
                pos: v2.create(61, 20),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_09",
                pos: v2.create(63, 24),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(52, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(60, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier || "loot_tier_1",
                pos: v2.create(53, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: params.specialCrate || "crate_08",
                pos: v2.create(34, 14),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(38.5, 14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(38, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(41, -9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_01: 2, crate_26: 1 }),
                pos: v2.create(33.5, -13.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.propaneTank || "",
                pos: v2.create(38, -15),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_03: 1, crate_25: 1, }),
                pos: v2.create(42, -20),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_06",
                pos: v2.create(42, -25),
                scale: 1,
                ori: 1,
                inheritOri: true,
            },
            {
                type: "crate_01",
                pos: v2.create(55, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(50, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(50.75, 2.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(62, -8),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier || "loot_tier_1",
                pos: v2.create(54.5, -16),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(47, -10),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(60, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(57, -32),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createNoMansLandVertical(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
        groundTintPath?: number;
        loot_tier?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(20, 125)),
        ],
        mapGroundPatches: [
            // {
            //     bound: collider.createAabbExtents(v2.create(0, 0), v2.create(20, 125)),
            //     color: params.groundTintPath || 0x653313,
            //     roughness: 0.05,
            //     offsetDist: 1,
            // },
            // {
            //     bound: collider.createAabbExtents(v2.create(0, -130), v2.create(14, 10)),
            //     color: params.groundTintPath || 0x653313,
            //     roughness: 0.05,
            //     offsetDist: 1,
            // },
        ],
        floor: {
            surfaces: [
            ],
            imgs: [
            ],
        },
        ceiling: {
            zoomRegions: [
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
            ],
        },
        mapObjects: [
            {
                type: "pillbox_complex_01",
                pos: v2.create(50, 50),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_complex_01",
                pos: v2.create(-50, -50),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(25, -65),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(25, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(30, -80),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(30, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(30, -75.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(29.5, -63.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_25",
                pos: v2.create(29.5, -67),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(35, -70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-25, 65),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-25, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-30, 80),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-30, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-30, 75.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(-29.5, 63.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_25",
                pos: v2.create(-29.5, 67),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-35, 70),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -90),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 90),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createNoMansLandHorizontal(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
        groundTintPath?: number;
        loot_tier?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
            ],
        },
        zIdx: 1,
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(20, 125)),
        ],
        mapGroundPatches: [
            // {
            //     bound: collider.createAabbExtents(v2.create(0, 0), v2.create(20, 125)),
            //     color: params.groundTintPath || 0x653313,
            //     roughness: 0.05,
            //     offsetDist: 1,
            // },
            // {
            //     bound: collider.createAabbExtents(v2.create(0, -130), v2.create(14, 10)),
            //     color: params.groundTintPath || 0x653313,
            //     roughness: 0.05,
            //     offsetDist: 1,
            // },
        ],
        floor: {
            surfaces: [
            ],
            imgs: [
            ],
        },
        ceiling: {
            zoomRegions: [
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
            ],
        },
        mapObjects: [
            {
                type: "pillbox_complex_01",
                pos: v2.create(50, 50),
                scale: 1,
                ori: 0,
            },
            {
                type: "pillbox_complex_01",
                pos: v2.create(-50, -50),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(25, -65),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(25, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(30, -80),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(30, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(30, -75.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(29.5, -63.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_25",
                pos: v2.create(29.5, -67),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(35, -70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-25, 65),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-25, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-30, 80),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-30, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-30, 75.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(-29.5, 63.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_25",
                pos: v2.create(-29.5, 67),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-35, 70),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -90),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(10, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-10, 75),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(0, 90),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createFactionFortress(overrides: DeepPartial<BuildingDef>, params: {
    fortress_bunker?: BuildingChildObjType;
    loot_tier_center?: BuildingChildObjType;
    loot_tier_center2?: BuildingChildObjType;
    loot_tier_docks?: BuildingChildObjType;
    groundTintGp?: number;
    groundTintPath?: number;
    concreteColor?: number;
    north_statue?: BuildingChildObjType;
    south_statue?: BuildingChildObjType;
    east_statue?: BuildingChildObjType;
    west_statue?: BuildingChildObjType;
    north_west_center_object?: BuildingChildObjType;
    north_east_center_object?: BuildingChildObjType;
    south_west_center_object?: BuildingChildObjType;
    south_east_center_object?: BuildingChildObjType;
    north_faction_crate_1?: BuildingChildObjType;
    north_faction_crate_2?: BuildingChildObjType;
    south_faction_crate_1?: BuildingChildObjType;
    south_faction_crate_2?: BuildingChildObjType;
    east_faction_crate_1?: BuildingChildObjType;
    east_faction_crate_2?: BuildingChildObjType;
    west_faction_crate_1?: BuildingChildObjType;
    west_faction_crate_2?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(-35, -35),
                    ),
                    color: 0x3a3a3a,
                },
                { //west side docks
                    collider: collider.createAabbExtents(
                        v2.create(150.75, 1.5),
                        v2.create(30, 54.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(157.5, 65),
                        v2.create(23, 10),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(191, -31.0),
                        v2.create(10.5, 21.5),
                    ),
                    color: 0x3a3a3a,
                },
                { //east side docks
                    collider: collider.createAabbExtents(
                        v2.create(-150.75, 1.5),
                        v2.create(30, 54.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-157.5, 65),
                        v2.create(23, 10),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-191, -31.0),
                        v2.create(10.5, 21.5),
                    ),
                    color: 0x3a3a3a,
                },
                { //faction statue map sprite
                    collider: collider.createAabbExtents(
                        v2.create(130, 0),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-130, 0),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 130),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, -130),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
            ],
        },
        terrain: {
            spawnPriority: 100,
            grass: true,
            beach: false
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(45, 45)),//center
            collider.createAabbExtents(v2.create(80, 0), v2.create(40, 18)),//bridge
            collider.createAabbExtents(v2.create(-80, 0), v2.create(40, 18)),//bridge
            collider.createAabbExtents(v2.create(0, 80), v2.create(18, 40)),//bridge
            collider.createAabbExtents(v2.create(0, -80), v2.create(18, 40)),//bridge
            //east side faction area clearing
            collider.createAabbExtents(v2.create(149.5, -1), v2.create(29.5, 54)),
            collider.createAabbExtents(v2.create(156.5, 62.5), v2.create(22.5, 9.5)),
            collider.createAabbExtents(v2.create(189.5, -31), v2.create(10.5, 24),),
            collider.createAabbExtents(v2.create(190, 25), v2.create(8, 15),),
            collider.createAabbExtents(v2.create(190, 3), v2.create(10, 8),),
            //west side faction area clearing
            collider.createAabbExtents(v2.create(-149.5, -1), v2.create(29.5, 54)),
            collider.createAabbExtents(v2.create(-156.5, 62.5), v2.create(22.5, 9.5)),
            collider.createAabbExtents(v2.create(-189.5, -31), v2.create(10.5, 24),),
            collider.createAabbExtents(v2.create(-190, 25), v2.create(8, 15),),
            collider.createAabbExtents(v2.create(-190, 3), v2.create(10, 8),),
            //north side faction area clearing
            collider.createAabbExtents(v2.create(0, 160), v2.create(8, 45)),
            collider.createAabbExtents(v2.create(-30, 140), v2.create(18, 20)),//lower house
            collider.createAabbExtents(v2.create(-12, 141), v2.create(7, 2)),//path to lower house
            collider.createAabbExtents(v2.create(-33, 180), v2.create(18, 20)),//upper house
            collider.createAabbExtents(v2.create(-12, 170), v2.create(7, 2)),//path to upper house
            collider.createAabbExtents(v2.create(12, 160), v2.create(7, 2)),//path to barn
            collider.createAabbExtents(v2.create(16, 160), v2.create(5, 7)),//barn entrance
            collider.createAabbExtents(v2.create(32, 160), v2.create(16.5, 28)),//barn
            collider.createAabbExtents(v2.create(32, 125), v2.create(9, 6)),//lower shack
            collider.createAabbExtents(v2.create(28, 195), v2.create(9, 6)),//upper shack
            collider.createAabbExtents(v2.create(-25, 208), v2.create(12.5, 8)),//grass patch
            collider.createAabbExtents(v2.create(33, 210), v2.create(14, 8),), //outhouses
            //south side faction area clearing
            collider.createAabbExtents(v2.create(0, -160), v2.create(8, 45)),
            collider.createAabbExtents(v2.create(-30, -140), v2.create(18, 20)),//upper house
            collider.createAabbExtents(v2.create(-12, -139), v2.create(7, 2)),//path to upper house
            collider.createAabbExtents(v2.create(-30, -180), v2.create(18, 20)),//lower house
            collider.createAabbExtents(v2.create(-12, -190), v2.create(7, 2)),//path to lower house
            collider.createAabbExtents(v2.create(12, -160), v2.create(7, 2)),//path to barn
            collider.createAabbExtents(v2.create(16, -160), v2.create(5, 7)),//barn entrance
            collider.createAabbExtents(v2.create(32, -160), v2.create(16.5, 28)),//barn
            collider.createAabbExtents(v2.create(28, -125), v2.create(9, 6)),//upper shack
            collider.createAabbExtents(v2.create(32, -195), v2.create(9, 6)),//lower shack
            collider.createAabbExtents(v2.create(-25, -208), v2.create(12.5, 8)),//grass patch
            collider.createAabbExtents(v2.create(33, -210), v2.create(14, 8),), //outhouses
            //pillboxes
            //pillbox northeast
            collider.createAabbExtents(v2.create(130, 150), v2.create(30, 42)), //pillbox building
            collider.createAabbExtents(v2.create(165, 170), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(170, 150), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(165, 130), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(85, 150), v2.create(20, 35)), //rear area
            //pillbox northwest
            collider.createAabbExtents(v2.create(-130, 150), v2.create(30, 42)), //pillbox building
            collider.createAabbExtents(v2.create(-165, 170), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-170, 150), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-165, 130), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-85, 150), v2.create(20, 35)), //rear area
            //pillbox southeast
            collider.createAabbExtents(v2.create(130, -150), v2.create(30, 42)), //pillbox building
            collider.createAabbExtents(v2.create(165, -170), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(170, -150), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(165, -130), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(85, -150), v2.create(20, 35)), //rear area
            //pillbox southwest
            collider.createAabbExtents(v2.create(-130, -150), v2.create(30, 42)), //pillbox building
            collider.createAabbExtents(v2.create(-165, -170), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-170, -150), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-165, -130), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(-85, -150), v2.create(20, 35)), //rear area
        ],
        mapGroundPatches: [
            {//cross road
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(6, 200)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-7.5, 141), v2.create(9, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(7.5, 160.0), v2.create(9, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-7.5, 170), v2.create(9, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-7.5, -139.475), v2.create(9, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(7.5, -160), v2.create(9, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-7.5, -190), v2.create(9, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//docks cross road
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(145, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//center patch
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(-37.5, -37.5)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.05,
                offsetDist: 1,
            },
            { // north grass patch
                bound: collider.createAabbExtents(v2.create(-25, 208), v2.create(12, 8),),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            { // north outhouse grass patch
                bound: collider.createAabbExtents(v2.create(33, 210), v2.create(14, 8),),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            { // south grass patch
                bound: collider.createAabbExtents(v2.create(-25, -208), v2.create(12, 8),),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            { // south outhouse grass patch
                bound: collider.createAabbExtents(v2.create(33, -210), v2.create(14, 8),),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            { // east grass patch
                bound: collider.createAabbExtents(
                    v2.create(190, 25),
                    v2.create(8, 15),
                ),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            { // west grass patch
                bound: collider.createAabbExtents(
                    v2.create(-190, 25),
                    v2.create(8, 15),
                ),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        ori: 0,
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(-37.5, -37.5),
                        ),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(149.5, -1), v2.create(29.5, 54),), //east docks main
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(156.5, 62.5), v2.create(22.5, 9.5),), //east docks upper
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(189.5, -31), v2.create(10.5, 24),), //east docks lower
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(-149.5, -1), v2.create(29.5, 54),), //west docks main
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(-156.5, 62.5), v2.create(22.5, 9.5),), //west docks upper
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(-189.5, -31), v2.create(10.5, 24),), //west docks lower
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-complex-warehouse-floor-04.img",
                    pos: v2.create(160, 8.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-complex-warehouse-floor-04.img",
                    pos: v2.create(-160, 8.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    mirrorX: true,
                },
            ],
        },
        mapObjects: [
            {
                type: "bridge_xlg_structure_02",
                pos: v2.create(80, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.east_statue,
                pos: v2.create(130, 0),
                scale: 2,
                ori: 2,
            },
            {
                type: "bridge_xlg_structure_02",
                pos: v2.create(-80, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.west_statue,
                pos: v2.create(-130, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: "bridge_xlg_structure_02",
                pos: v2.create(0, 80),
                scale: 2,
                ori: 1,
            },
            {
                type: params.north_statue,
                pos: v2.create(0, 130),
                scale: 2,
                ori: 3,
            },
            {
                type: "bridge_xlg_structure_02",
                pos: v2.create(0, -80),
                scale: 2,
                ori: 1,
            },
            {
                type: params.south_statue,
                pos: v2.create(0, -130),
                scale: 2,
                ori: 1,
            },
            //pillboxes
            {
                type: "pillbox_complex_01",
                pos: v2.create(130, 150),
                scale: 2,
                ori: 2,
            },
            {
                type: "pillbox_complex_01",
                pos: v2.create(-130, 150),
                scale: 2,
                ori: 0,
            },
            {
                type: "pillbox_complex_01",
                pos: v2.create(130, -150),
                scale: 2,
                ori: 2,
            },
            {
                type: "pillbox_complex_01",
                pos: v2.create(-130, -150),
                scale: 2,
                ori: 0,
            },
            //obstacles
            //
            //center
            // {
            //     type: "bunker_structure_12", //core bunker, unfinished
            //     pos: v2.create(0, 0),
            //     scale: 1,
            //     ori: 0,
            // },
            {
                type: randomObstacleType({
                    case_04: 19,
                    case_12: 1,
                }),
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(10, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-10, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(0, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, -10),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(0, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                }),
                pos: v2.create(11, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                }),
                pos: v2.create(11, -5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                }),
                pos: v2.create(-11, 5.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                }),
                pos: v2.create(-11, -5.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(11, 11),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(11, -11),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-11, 11),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-11, -11),
                scale: 1,
                ori: 3,
            },
            {
                type: "mil_crate_06",
                pos: v2.create(-11, 15.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-11, -16.25),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(25, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(-25, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(0, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(0, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(18, -18),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(-18, 18),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(20, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(30, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-20, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-30, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(20, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(30, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-20, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-30, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(40, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(40, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-40, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-40, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(35, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(31, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-35, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-31, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, 35),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_01",
                pos: v2.create(2, 31),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, -35),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_01",
                pos: v2.create(2, -31),
                scale: 1,
                ori: 2,
            },
            {
                type: "loot_tier_verde_outfit",
                pos: v2.create(35, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_verde_outfit",
                pos: v2.create(-35, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.north_west_center_object,
                pos: v2.create(-30, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.north_east_center_object,
                pos: v2.create(30, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.south_west_center_object,
                pos: v2.create(-30, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.south_east_center_object,
                pos: v2.create(30, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(20, 28.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(14, 28.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.fortress_bunker,
                pos: v2.create(30, 14),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(24.5, 34),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(34, 19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(29, 19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(35, 24),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(29, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(25, 19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-20, -28.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-14, -28.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-28.5, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-24.5, -34),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-34, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-29, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-35, -24),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-29, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-25, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(30, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(25, -21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(21.5, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(35, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(35, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(26, -10),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_02",
                pos: v2.create(18, -32),
                scale: 1,
                ori: 3,
            },
            {
                type: "sandbags_02",
                pos: v2.create(10, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(17, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(25, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_06: 2,
                    "": 1,
                }),
                pos: v2.create(30, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-26, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-21.5, 25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-25, 21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-35, 22),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-35, 17),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-26, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_02",
                pos: v2.create(-18, 32),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-10, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(-17, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(-21.5, 21.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_06: 2,
                    "": 1,
                }),
                pos: v2.create(-25, 16.5),
                scale: 1,
                ori: 1,
            },
            { //south
                type: "barn_01",
                pos: v2.create(30, -160),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_red_01",
                pos: v2.create(-30, -140),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_red_02",
                pos: v2.create(-30, -180),
                scale: 1,
                ori: 3,
            },
            {
                type: "shack_01",
                pos: v2.create(30, -125),
                scale: 1,
                ori: 2,
            },
            {
                type: "shack_01",
                pos: v2.create(30, -195),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ outhouse_01: 5, outhouse_02: 1 }),
                pos: v2.create(30, -212),
                scale: 1,
                ori: 2,
            },
            {
                type: "outhouse_01",
                pos: v2.create(40, -210),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(23, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(23, -215),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-2, -150),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-2, -160),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, -165),
                scale: 1,
                ori: 0,
            },
            {
                type: params.south_faction_crate_1,
                pos: v2.create(-4, -170),
                scale: 1,
                ori: 0,
            },
            {
                type: params.south_faction_crate_2,
                pos: v2.create(-5, -165),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-33, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-28, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-16, -203),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-16, -208),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-18, -211),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-21, -206),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-25, -203),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                }),
                pos: v2.create(-35, -203),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                }),
                pos: v2.create(-34, -206.5),
                scale: 1,
                ori: 0,
            },
            { //north
                type: "barn_01",
                pos: v2.create(30, 160),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_red_01",
                pos: v2.create(-30, 140),
                scale: 1,
                ori: 3,
            },
            {
                type: "house_red_02",
                pos: v2.create(-30, 180),
                scale: 1,
                ori: 3,
            },
            {
                type: "shack_01",
                pos: v2.create(30, 125),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(30, 195),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ outhouse_01: 5, outhouse_02: 1 }),
                pos: v2.create(30, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(40, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(23, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(23, 215),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(2, 150),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-2, 160),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, 165),
                scale: 1,
                ori: 0,
            },
            {
                type: params.north_faction_crate_1,
                pos: v2.create(-4, 170),
                scale: 1,
                ori: 0,
            },
            {
                type: params.north_faction_crate_2,
                pos: v2.create(-5, 165),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-33, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-28, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-16, 203),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-16, 208),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-18, 211),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-21, 206),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-25, 203),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                }),
                pos: v2.create(-35, 203),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                }),
                pos: v2.create(-34, 206.5),
                scale: 1,
                ori: 0,
            },
            { //east
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(123.75, 34.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(130, 34.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(123.75, -37.0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(169.75, 50.0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(169.75, 32.0),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(155.75, -15.25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(172.75, -15.25),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(155.75, -5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(155.75, -48.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(172.75, -48.5),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_01",
                pos: v2.create(169.75, 20.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(169.75, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(174.75, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.east_faction_crate_1,
                pos: v2.create(171.75, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(165, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(158, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(153, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(145, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(142, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(174.75, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: params.east_faction_crate_2,
                pos: v2.create(158, 1),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(126.5, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(126.5, -21.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "warehouse_02",
                pos: v2.create(153, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: "warehouse_02",
                pos: v2.create(166, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(186, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(190, 36),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(194, 36),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    barrel_01: 2,
                    "": 1,
                }),
                pos: v2.create(196, 32),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_01: 10,
                    crate_04: 9,
                    crate_08: 1,
                }),
                pos: v2.create(188, 31),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 10,
                    crate_04: 9,
                    crate_08: 1,
                }),
                pos: v2.create(190, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: "chest_02",
                pos: v2.create(186, 14),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    crate_01: 10,
                    crate_04: 9,
                    crate_08: 1,
                }),
                pos: v2.create(194, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    barrel_01: 2,
                    "": 1,
                }),
                pos: v2.create(189, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                }),
                pos: v2.create(194, 14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.east_faction_crate_1,
                pos: v2.create(194, 24),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    outhouse_01: 5,
                    outhouse_02: 1,
                }),
                pos: v2.create(185, 4),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(195, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(188, -3),
                scale: 1,
                ori: 0,
            },
            // west
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-123.75, 34.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-130, 34.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-123.75, -37.0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-169.75, 50.0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-169.75, 32.0),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-155.75, -15.25),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-172.75, -15.25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-155.75, -5.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-155.75, -48.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-172.75, -48.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-169.75, 20.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-169.75, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-174.75, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.west_faction_crate_1,
                pos: v2.create(-171.75, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-165, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-158, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-153, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-145, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-142, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-174.75, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: params.west_faction_crate_2,
                pos: v2.create(-158, 1),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-126.5, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-126.5, -21.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "warehouse_02",
                pos: v2.create(-153, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: "warehouse_02",
                pos: v2.create(-166, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 5,
                    crate_04: 4,
                    crate_08: 1,
                }),
                pos: v2.create(-186, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-190, 36),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-194, 36),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    barrel_01: 2,
                    "": 1,
                }),
                pos: v2.create(-196, 32),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_01: 10,
                    crate_04: 9,
                    crate_08: 1,
                }),
                pos: v2.create(-188, 31),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 10,
                    crate_04: 9,
                    crate_08: 1,
                }),
                pos: v2.create(-190, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: "chest_02",
                pos: v2.create(-186, 14),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_01: 10,
                    crate_04: 9,
                    crate_08: 1,
                }),
                pos: v2.create(-194, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    barrel_01: 2,
                    "": 1,
                }),
                pos: v2.create(-189, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                }),
                pos: v2.create(-194, 14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.west_faction_crate_1,
                pos: v2.create(-194, 24),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    outhouse_01: 5,
                    outhouse_02: 1,
                }),
                pos: v2.create(-185, 4),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-195, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-188, -3),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createFactionFortressDesert(overrides: DeepPartial<BuildingDef>, params: {
    groundTintPath?: number;
    concreteColor?: number;
    north_west_center_object?: BuildingChildObjType;
    north_east_center_object?: BuildingChildObjType;
    south_west_center_object?: BuildingChildObjType;
    south_east_center_object?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: {
            spawnPriority: 100,
            grass: true,
            beach: false
        },
        oris: [0, 1],
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(20, 0), v2.create(15, 15)),
            collider.createAabbExtents(v2.create(0, -32), v2.create(25, 5)),//small lower piece
            collider.createAabbExtents(v2.create(-27, -12), v2.create(10, 25)),//big wide left piece
            collider.createAabbExtents(v2.create(-5, -5), v2.create(15, 15)),//big wide left piece
            collider.createAabbExtents(v2.create(0, 22), v2.create(-37.5, 15)),
            collider.createAabbExtents(v2.create(13, 64), v2.create(3, 5)),
            // collider.createAabbExtents(v2.create(-13, 96), v2.create(3, 5)),
            collider.createAabbExtents(v2.create(13, -64), v2.create(3, 5)),
            // collider.createAabbExtents(v2.create(-13, -96), v2.create(3, 5)),
            collider.createAabbExtents(v2.create(64, 13), v2.create(5, 3)),
            // collider.createAabbExtents(v2.create(96, -13), v2.create(5, 3)),
            collider.createAabbExtents(v2.create(-64, 13), v2.create(5, 3)),
            // collider.createAabbExtents(v2.create(-96, -13), v2.create(5, 3)),
            collider.createAabbExtents(v2.create(35, 0), v2.create(3, 5)),
            collider.createAabbExtents(v2.create(-35, 0), v2.create(3, 5)),
            collider.createAabbExtents(v2.create(0, 35), v2.create(5, 3)),
            collider.createAabbExtents(v2.create(0, -35), v2.create(5, 3)),
            collider.createAabbExtents(v2.create(-30, 30), v2.create(5, 5)),
            collider.createAabbExtents(v2.create(30, -30), v2.create(5, 5)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(20, 0), v2.create(15, 15)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, -32), v2.create(35, 5)),//small lower piece
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 22), v2.create(-37.5, 15)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-27, -12), v2.create(10, 25)),//big wide left piece
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {//center asphalt
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(20, 0), v2.create(15, 15)),
                        collider.createAabbExtents(v2.create(0, -32), v2.create(35, 5)),//small lower piece
                        collider.createAabbExtents(v2.create(0, 22), v2.create(-37.5, 15)),
                        collider.createAabbExtents(v2.create(-27, -12), v2.create(10, 25)),//big wide left piece
                    ],
                },
            ],
            imgs: [
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "stone_06",//northern bridge pillars
                pos: v2.create(13, 64),
                scale: 1,
                ori: 1,
                inheritOri: true,
            },
            // {
            //     type: "stone_06",
            //     pos: v2.create(-13, 96),
            //     scale: 1,
            //     ori: 1,
            //     inheritOri: true,
            // },
            {
                type: "stone_06",//southern bridge pillars
                pos: v2.create(13, -64),
                scale: 1,
                ori: 1,
                inheritOri: true,
            },
            // {
            //     type: "stone_06",
            //     pos: v2.create(-13, -96),
            //     scale: 1,
            //     ori: 1,
            //     inheritOri: true,
            // },
            {
                type: "stone_06",//eastern bridge pillars
                pos: v2.create(64, 13),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            // {
            //     type: "stone_06",
            //     pos: v2.create(96, -13),
            //     scale: 1,
            //     ori: 0,
            //     inheritOri: true,
            // },
            {
                type: "stone_06",//western bridge pillars
                pos: v2.create(-64, 13),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            // {
            //     type: "stone_06",
            //     pos: v2.create(-96, -13),
            //     scale: 1,
            //     ori: 0,
            //     inheritOri: true,
            // },
            //center area structures
            {
                type: params.north_west_center_object,
                pos: v2.create(-30, 30),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.north_east_center_object,
                pos: v2.create(30, 30),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.south_west_center_object,
                pos: v2.create(-30, -30),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.south_east_center_object,
                pos: v2.create(30, -30),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_05c",
                pos: v2.create(0, 2),
                scale: 2,
                ori: 0,
                inheritOri: true,
            },
            {
                type: "case_05",
                pos: v2.create(0, -2),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(20, 28.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(14, 28.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_18",
                pos: v2.create(-10, -5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-28.5, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-34, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-29, -19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(35, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-35, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, 35),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, -35),
                scale: 1,
                ori: 2,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLakeComplex_01(overrides: DeepPartial<BuildingDef>, params: {
    groundTintLt?: number;
    groundTintGp?: number;
    groundTintPath?: number;
    concreteColor?: number;
    tree?: BuildingChildObjType;
    candle?: BuildingChildObjType;
    loot_tier_center?: BuildingChildObjType;
    loot_tier_center2?: BuildingChildObjType;
    loot_tier_docks?: BuildingChildObjType;
    loot_tier_center_melee?: BuildingChildObjType;
    loot_tier_center_armor?: BuildingChildObjType;
    centerObject?: BuildingChildObjType;
    fortressBunker?: BuildingChildObjType;
    pillboxComplex?: BuildingChildObjType;
    warehouse1?: BuildingChildObjType;
    warehouse2?: BuildingChildObjType;
    bank?: BuildingChildObjType;
    barracks?: BuildingChildObjType;
    bridges?: BuildingChildObjType;
    northStatue?: BuildingChildObjType;
    southStatue?: BuildingChildObjType;
    eastStatue?: BuildingChildObjType;
    westStatue?: BuildingChildObjType;
    northWestObject?: BuildingChildObjType;
    northEastObject?: BuildingChildObjType;
    southWestObject?: BuildingChildObjType;
    southEastObject?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [],
        },
        terrain: {
            spawnPriority: 100,
            grass: true,
            beach: false
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(88, 88)),//center
            collider.createAabbExtents(v2.create(30, 85), v2.create(15, 15)),//center top grass
            collider.createAabbExtents(v2.create(-30, -85), v2.create(15, 15)),//center bottom grass
            collider.createAabbExtents(v2.create(85, -30), v2.create(15, 15)),//center right grass
            collider.createAabbExtents(v2.create(-85, 30), v2.create(15, 15)),//center left grass
            collider.createAabbExtents(v2.create(125, 0), v2.create(40, 18)),//bridge
            collider.createAabbExtents(v2.create(-125, 0), v2.create(40, 18)),//bridge
            collider.createAabbExtents(v2.create(0, 125), v2.create(18, 40)),//bridge
            collider.createAabbExtents(v2.create(0, -125), v2.create(18, 40)),//bridge
            collider.createAabbExtents(v2.create(0, 0), v2.create(10, 250)),//crossroad
            //north town
            collider.createAabbExtents(v2.create(-15, 210), v2.create(70, 10)),//north road
            collider.createAabbExtents(v2.create(-40, 240), v2.create(28, 16.5)),//north barn
            collider.createAabbExtents(v2.create(-100, 241), v2.create(29, 23)),//north bank
            collider.createAabbExtents(v2.create(-40, 224), v2.create(7, 5)),//north barn entrance
            collider.createAabbExtents(v2.create(30, 238), v2.create(18, 18)),//north red house
            collider.createAabbExtents(v2.create(30, 184), v2.create(20, 18)),//north lower red house
            collider.createAabbExtents(v2.create(-65, 184), v2.create(20, 18)),//north lower red house2
            collider.createAabbExtents(v2.create(75, 215), v2.create(20, 35)),//north pillbox complex rear
            collider.createAabbExtents(v2.create(112, 216), v2.create(38, 42)),//north pillbox
            collider.createAabbExtents(v2.create(155, 216), v2.create(12, 30)),//north pillbox hedgehogs
            collider.createAabbExtents(v2.create(-28, 184), v2.create(18, 18)),//north grass patch
            collider.createAabbExtents(v2.create(-96, 202), v2.create(7, 7)),
            collider.createAabbExtents(v2.create(-98, 213), v2.create(8, 4)),
            //south town
            collider.createAabbExtents(v2.create(15, -210), v2.create(70, 10)),//south road
            collider.createAabbExtents(v2.create(40, -240), v2.create(28, 16.5)),//south barn
            collider.createAabbExtents(v2.create(100, -241), v2.create(29, 23)),//south bank
            collider.createAabbExtents(v2.create(40, -224), v2.create(7, 5)),//south barn entrance
            collider.createAabbExtents(v2.create(-30, -238), v2.create(18, 18)),//south red house
            collider.createAabbExtents(v2.create(-30, -184), v2.create(20, 18)),//south lower red house
            collider.createAabbExtents(v2.create(65, -184), v2.create(20, 18)),//south lower red house2
            collider.createAabbExtents(v2.create(-75, -215), v2.create(20, 35)),//south pillbox complex rear
            collider.createAabbExtents(v2.create(-112, -216), v2.create(38, 42)),//south pillbox
            collider.createAabbExtents(v2.create(-155, -216), v2.create(12, 30)),//south pillbox hedgehogs
            collider.createAabbExtents(v2.create(28, -184), v2.create(18, 18)),//south grass patch
            collider.createAabbExtents(v2.create(96, -202), v2.create(7, 7)),
            collider.createAabbExtents(v2.create(98, -213), v2.create(8, 4)),
            //east docks
            collider.createAabbExtents(v2.create(210, 0), v2.create(45, 80)),
            //west docks
            collider.createAabbExtents(v2.create(-210, 0), v2.create(45, 80)),
        ],
        mapGroundPatches: [
            {//cross road
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(6, 250)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//north road
                bound: collider.createAabbExtents(v2.create(-15, 210), v2.create(70, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(30, 220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(40, 200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-40, 220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-55, 200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-73, 221.5), v2.create(2, 9)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-78, 228.5), v2.create(5, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-96, 202), v2.create(7, 7)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//south road
                bound: collider.createAabbExtents(v2.create(15, -210), v2.create(70, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-30, -220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-40, -200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(40, -220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(55, -200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(73, -221.5), v2.create(2, 9)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(78, -228.5), v2.create(5, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(96, -202), v2.create(7, 7)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//docks cross road
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(195, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//east docks
                bound: collider.createAabbExtents(v2.create(210, 0), v2.create(45, 80)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0,
                offsetDist: 1,
            },
            {//west docks
                bound: collider.createAabbExtents(v2.create(-210, 0), v2.create(45, 80)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0,
                offsetDist: 1,
            },
            {//north grass patch
                bound: collider.createAabbExtents(v2.create(-28, 184), v2.create(18, 18)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//south grass patch
                bound: collider.createAabbExtents(v2.create(28, -184), v2.create(18, 18)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//center top grass
                bound: collider.createAabbExtents(v2.create(30, 85), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center bottom grass
                bound: collider.createAabbExtents(v2.create(-30, -85), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center right grass
                bound: collider.createAabbExtents(v2.create(85, -30), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center left grass
                bound: collider.createAabbExtents(v2.create(-85, 30), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center concrete
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(80, 80)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0,
                offsetDist: 1,
            },
        ],
        ori: 0,
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents( v2.create(0, 0),v2.create(80, 80), ),
                        collider.createAabbExtents( v2.create(210, 0), v2.create(45, 80) ),
                        collider.createAabbExtents( v2.create(-210, 0), v2.create(45, 80) ),
                    ],
                },
            ],
            imgs: [],
        },
        mapObjects: [
            {
                type: params.centerObject || "",
                pos: v2.create(0, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(125, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.eastStatue,
                pos: v2.create(175, 0),
                scale: 2,
                ori: 2,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(-125, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.westStatue,
                pos: v2.create(-175, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(0, 125),
                scale: 2,
                ori: 1,
            },
            {
                type: params.northStatue,
                pos: v2.create(0, 175),
                scale: 2,
                ori: 3,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(0, -125),
                scale: 2,
                ori: 1,
            },
            {
                type: params.southStatue,
                pos: v2.create(0, -175),
                scale: 2,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(75, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(75, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-75, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-75, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, 75),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(6, 75),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(0, 68),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, -75),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-6, -75),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(0, -68),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(80, 80),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(80, -80),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-80, 80),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-80, -80),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 50),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, -70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, -50),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(86, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_01",
                pos: v2.create(90, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(98, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center || "loot_tier_1",
                pos: v2.create(87, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(88, -47),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(83, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -50),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, 70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, 50),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-86, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-92, 44),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2 || "loot_tier_1",
                pos: v2.create(-86, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(-87, 20),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(70, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(50, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(40, 85.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(18, 97),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(17, 85),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(17, 90),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(22, 87),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(22, 92),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(38, 93),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-70, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-50, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-30, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-20, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(70, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(50, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(30, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(20, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-70, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-50, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-40, -85),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(-40, -92),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-30, -81.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_02",
                pos: v2.create(-20, -95),
                scale: 1,
                ori: 2,
            },
            {
                type: params.loot_tier_center || "loot_tier_1",
                pos: v2.create(-24, -85),
                scale: 1,
                ori: 2,
            },
            //center area
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(45, 0),
                scale: 2,
                ori: 1,
            },
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(37, 52),
                scale: 2,
                ori: 0,
            },
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(-45, 0),
                scale: 2,
                ori: 1,
            },
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(-37, -52),
                scale: 2,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    case_04: 19,
                    case_12: 1,
                }),
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    "": 1,
                }),
                pos: v2.create(5, 5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(10, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(15, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(14, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(10, -2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(10, -6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(5.5, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    "": 1,
                }),
                pos: v2.create(-5, -5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-10, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-15, -2),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(-14, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-10, 2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-10, 6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(0, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_10: 19,
                    crate_11: 1,
                }),
                pos: v2.create(0, 18),
                scale: 1,
                ori: 0,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(-1, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(0.5, 7),
                scale: 1,
                ori: 1,
            },
            {
                type: params.candle || "",
                pos: v2.create(-1, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(0, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_scopes_sniper",
                pos: v2.create(0, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_07",
                pos: v2.create(0, -10),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center_armor || "loot_tier_fortress_armor",
                pos: v2.create(0, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier_center_melee || "loot_tier_faction_fortress_melee",
                pos: v2.create(0, -19),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(11, 11),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(11, -11),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, 11),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, -11),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, 16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, -16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, 16.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, -16.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, 22),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, 22),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, -22),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    mil_crate_06: 1,
                    "": 1,
                }),
                pos: v2.create(-11, -26.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(29, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject || "crate_02f",
                pos: v2.create(29, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southEastObject || "crate_22",
                pos: v2.create(24, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(24, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(21, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(23, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-29, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northWestObject || "crate_19f",
                pos: v2.create(-29, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northEastObject || "crate_23f",
                pos: v2.create(-24, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-24, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-23, 15),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-21, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier_center || "loot_tier_1",
                pos: v2.create(21, -26),
                scale: 1,
                ori: 1,
            },
            //other center objects
            {
                type: "sandbags_02",
                pos: v2.create(28.5, 14),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_06",
                pos: v2.create(29.5, 19),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(28.5, -14),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-28.5, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_surviv",
                pos: v2.create(-28.5, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-29.5, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(54, 35.5),
                scale: 1,
                ori: 1,
            },
            {
                type: params.fortressBunker,
                pos: v2.create(39, 35.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(54, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(62, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(57.5, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(52.5, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_26",
                pos: v2.create(34, 25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(50, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "mil_crate_02",
                pos: v2.create(44.75, 31),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-54, -35.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-37, -35.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(61.5, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(61, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(61, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(65.5, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(60, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(67, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(77, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(77, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(78, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(72, -16),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-61.5, 14),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-61, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-61, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(-65.5, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(-60, 4.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-67, 16),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-77, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-77, 16),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-78, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(-72, -16),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(61.5, -14),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-61.5, -14),
                scale: 1,
                ori: 2,
            },
            //top left corner of center
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-11, 43),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-11, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-17, 43),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-17, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-23, 43),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-23, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-11, 32.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-28, 26.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-24, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-20, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-24, 27),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-24, 22.5),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(0, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-3.5, 38),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(10, 46),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, 54),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(0, 58),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-77, 43),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-77, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-60, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-64, 55),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-67.5, 59),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-67.5, 63),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-71.5, 63),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(-60, 48),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northEastObject,
                pos: v2.create(-38.5, 59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-38.5, 64),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-33.5, 59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-33.5, 64),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-33.5, 68),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-22, 71),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(-40, 71),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-33.5, 71.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-45, 59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-53.5, 61),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-45, 66),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                    "": 1,
                }),
                pos: v2.create(-49.5, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(-49, 63.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-40, 50),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-44, 54),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_26",
                pos: v2.create(-50, 56),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-40, 54),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-34, 39),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-56, 39),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-61, 37),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-60, 41.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(-52, 37),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(-52, 41),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    case_08: 4,
                    case_03: 1, 
                    chest_02: 5
                }),
                pos: v2.create(-38, 41),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    crate_04: 1, 
                }),
                pos: v2.create(-42.5, 41),
                scale: 1,
                ori: 1,
            },
            {
                type: params.candle || "",
                pos: v2.create(-47, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-39, 37),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-33, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-52, 78),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-47, 78),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-78, 71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-76, 76),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-65, 76),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-61, 71),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_lumber_outfit",
                pos: v2.create(-70, 71),
                scale: 1,
                ori: 0,
            },
            //top right corner of center
            {
                type: "loot_tier_verde_outfit",
                pos: v2.create(75, 75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(25, 68.75),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(50, 66.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(53.5, 66.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(50, 70),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(53.5, 70),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(63, 70),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_08: 1,
                    crate_01: 2,
                }),
                pos: v2.create(45, 67.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    "": 1,
                }),
                pos: v2.create(40, 67.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(74, 64),
                scale: 1,
                ori: 3,
            },
            {
                type: "chest_02",
                pos: v2.create(76, 71),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(60, 77),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(65, 77),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(41, 77),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(35, 77),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(76, 50),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(70.5, 55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(69, 31),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(25, 29),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(16, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(20.5, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(25, 36),
                scale: 1,
                ori: 0,
            },
            //bottom right corner of center
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(11, -43),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(11, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(17, -43),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(17, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(23, -43),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(23, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_02",
                pos: v2.create(10, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(6, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(14, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(10, -27.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(33, -27),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(29, -24),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(29, -28.5),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(0, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(5, -38.20),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-1, -38.20),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-7, -38.20),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-12, -41),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-10, -63),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-7.5, -49),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-3, -49),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(2, -49),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, -54),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(0, -58),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(77, -43),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(77, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: "shack_02",
                pos: v2.create(60, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: params.candle || "",
                pos: v2.create(64, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2,
                pos: v2.create(60, -48),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(28.5, -59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(28.5, -64),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject,
                pos: v2.create(33.5, -59),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southEastObject,
                pos: v2.create(33.5, -64),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(33.5, -68),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(22, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(40, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(33.5, -71.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(45, -59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(53.5, -61),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(45, -66),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(49.5, -60),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1,
                    "": 1, 
                }),
                pos: v2.create(49, -63.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(40, -50),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(44, -54),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_26",
                pos: v2.create(50, -56),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(40, -54),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(34, -39),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(56, -39),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(61, -37),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(60, -41.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(52, -37),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 2,
                    crate_25: 1, 
                }),
                pos: v2.create(52, -41),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    case_08: 4,
                    case_03: 1, 
                    chest_02: 5
                }),
                pos: v2.create(38, -41),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    crate_04: 1, 
                }),
                pos: v2.create(42.5, -41),
                scale: 1,
                ori: 1,
            },
            {
                type: params.candle || "",
                pos: v2.create(47, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(39, -37),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(33, -33),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(52, -78),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(47, -78),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(78, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(76, -76),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(65, -76),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(61, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_pineapple_outfit",
                pos: v2.create(70, -71),
                scale: 1,
                ori: 0,
            },
            //bottom left corner of center
            {
                type: "loot_tier_tarkhany_outfit",
                pos: v2.create(-75, -75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_04: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-25, -68.75),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(-50, -66.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(-53.5, -66.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(-50, -70),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                    "": 1,
                }),
                pos: v2.create(-53.5, -70),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(-63, -70),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_08: 1,
                    crate_01: 2,
                }),
                pos: v2.create(-45, -67.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    "": 1,
                }),
                pos: v2.create(-40, -67.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-74, -64),
                scale: 1,
                ori: 1,
            },
            {
                type: "chest_02",
                pos: v2.create(-76, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_26",
                pos: v2.create(-60, -77),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-65, -77),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-41, -77),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-35, -77),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.25,
                }),
                pos: v2.create(-76, -50),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-70.5, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(-69, -31),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center,
                pos: v2.create(-25, -29),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-62, -27),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-57, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-53, -25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-57, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-52, -30.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-16, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    barrel_01: 2,
                    "": 1,
                }),
                pos: v2.create(-20.5, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-25, -36),
                scale: 1,
                ori: 0,
            },
            //north town area
            {
                type: params.pillboxComplex || "pillbox_complex_01",
                pos: v2.create(120, 215),
                scale: 1,
                ori: 2,
            },
            {
                type: params.bank || "bank_01",
                pos: v2.create(-100, 240),
                scale: 1,
                ori: 0,
            },
            {
                type: params.barracks || "barracks_01",//"house_red_01",
                pos: v2.create(30, 238),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(30, 185),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_01",
                pos: v2.create(-40, 238),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_02",
                pos: v2.create(-65, 185),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    outhouse_01: 5,
                    outhouse_02: 1,
                }),
                pos: v2.create(-18, 195),
                scale: 1,
                ori: 3,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-15, 186),
                scale: 1,
                ori: 3,
            },
            {
                type: "barrel_01",
                pos: v2.create(-11, 192),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-14, 177),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-14, 170),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(-35, 173),
                scale: 1,
                ori: 2,
            },
            {
                type: params.northEastObject,
                pos: v2.create(-25.5, 174),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-20.5, 172),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-25.5, 169),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-18, 179.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_25",
                pos: v2.create(-18, 176),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, 198),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-33, 199),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-42, 193),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-28, 186),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-30, 178),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-19, 189),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-37, 184),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(-28, 196),
                scale: 1,
                ori: 0,
            },
            //other northern town objects
            {
                type: "loot_tier_guns",
                pos: v2.create(0, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(8, 202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-10, 202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(14, 206),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(33, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(38, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-8, 220),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-8, 216),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-8, 240),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-50, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-55, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, 215),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-99, 204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-94, 204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-98, 199),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-93, 199),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-104, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(-100, 215),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(-96, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-92, 215),
                scale: 1,
                ori: 0,
            },
            //south town area
            {
                type: params.pillboxComplex || "pillbox_complex_01",
                pos: v2.create(-120, -215),
                scale: 1,
                ori: 0,
            },
            {
                type: params.bank || "bank_01",
                pos: v2.create(100, -240),
                scale: 1,
                ori: 2,
            },
            {
                type: params.barracks || "barracks_01",//"house_red_01",
                pos: v2.create(-30, -238),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_02",
                pos: v2.create(-30, -185),
                scale: 1,
                ori: 2,
            },
            {
                type: "barn_01",
                pos: v2.create(40, -238),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(65, -185),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    outhouse_01: 5,
                    outhouse_02: 1,
                }),
                pos: v2.create(18, -195),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(15, -186),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(11, -192),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(14, -177),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(14, -170),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(35, -173),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject,
                pos: v2.create(25.5, -174),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southEastObject,
                pos: v2.create(20.5, -172),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(25.5, -169),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(18, -179.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_25",
                pos: v2.create(18, -176),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -198),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(33, -199),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(42, -193),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(28, -186),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(30, -178),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(19, -189),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(37, -184),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(28, -196),
                scale: 1,
                ori: 0,
            },
            //other southern town objects
            {
                type: "loot_tier_guns",
                pos: v2.create(0, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-8, -202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(10, -202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-14, -206),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-33, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-38, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(8, -220),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(8, -216),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(8, -240),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(50, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(55, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, -215),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(99, -204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(94, -204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(98, -199),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(93, -199),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(104, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(100, -215),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(96, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(92, -215),
                scale: 1,
                ori: 0,
            },
            //east docks area
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(210, 55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(190, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(230, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(191, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(197, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(203, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(210, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(208, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(213, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(218, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southEastObject,
                pos: v2.create(223.5, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northEastObject,
                pos: v2.create(223.5, 34),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(209, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(214, 23),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(220, 26),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(225, 23),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(225, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: "container_05",
                pos: v2.create(229, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(229, 25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(228, 18),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(228, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(211, 18),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(211, 12),
                scale: 1,
                ori: 3,
            },
            {
                type: params.candle || "",
                pos: v2.create(195, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(190, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(195, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 2,
                    crate_04: 1,
                    crate_08: 1,
                }),
                pos: v2.create(195, 17),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(190, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(171, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(169, 38),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(169, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(174, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(183, 26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(252, 38),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(252, 20.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(203, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(192, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(221, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(230, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(225, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(228, 76),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(249, 75),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_04",
                pos: v2.create(251, 68),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(169, 71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(174.5, 77),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(174.5, 72),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_25",
                pos: v2.create(174, 68),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(174, 55),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(210, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(229, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(225, 7),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(218, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(245, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(243, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(246.5, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(246.5, -45),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(246.5, -56),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(246.5, -61),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(213.5, -21),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(213.5, -38),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(213.5, -54),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_02",
                pos: v2.create(206, -46),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(205, -42),
                scale: 1,
                ori: 1,
            },
            {
                type: params.southEastObject,
                pos: v2.create(206, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(206, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(208, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(208, -10),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(173.5, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(173.5, -54),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(173.5, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(173.5, -41),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(174, -76),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(235, -76),
                scale: 1,
                ori: 3,
            },
            {
                type: "shack_02",
                pos: v2.create(249, -74),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(210, -77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(207, -72),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(205, -77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(200, -77),
                scale: 1,
                ori: 2,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(190, -71),
                scale: 1,
                ori: 2,
            },
            //west docks area
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(-210, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(-190, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(-230, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-191, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-197, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-203, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-210, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-208, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-213, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-218, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject,
                pos: v2.create(-223.5, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-223.5, -34),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-209, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-214, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-220, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-225, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(-225, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "container_05",
                pos: v2.create(-229, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-229, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-228, -18),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-228, -12),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-211, -18),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-211, -12),
                scale: 1,
                ori: 1,
            },
            {
                type: params.candle || "",
                pos: v2.create(-195, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-190, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-195, -12),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 2,
                    crate_04: 1,
                    crate_08: 1,
                }),
                pos: v2.create(-195, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-190, -19),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-171, -19),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-169, -38),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-169, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-174, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-183, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-252, -38),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-252, -20.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-203, -71),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_01",
                pos: v2.create(-192, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-221, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-230, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-225, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-228, -76),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-249, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(-251, -68),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-169, -71),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-174.5, -77),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-174.5, -72),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_25",
                pos: v2.create(-174, -68),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-174, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-210, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-229, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-225, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-218, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-245, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-243, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-246.5, 26),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-246.5, 45),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-246.5, 56),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-246.5, 61),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-213.5, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-213.5, 38),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-213.5, 54),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-206, 46),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-205, 42),
                scale: 1,
                ori: 1,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-206, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-206, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(-208, 25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-208, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-173.5, 26),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-173.5, 54),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-173.5, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-173.5, 41),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-174, 76),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-235, 76),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_02",
                pos: v2.create(-249, 74),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-210, 77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-207, 72),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(-205, 77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(-200, 77),
                scale: 1,
                ori: 2,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-190, 71),
                scale: 1,
                ori: 2,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}
function createLakeComplex_02(overrides: DeepPartial<BuildingDef>, params: {
    groundTintLt?: number;
    groundTintGp?: number;
    groundTintPath?: number;
    concreteColor?: number;
    tree?: BuildingChildObjType;
    candle?: BuildingChildObjType;
    loot_tier_center?: BuildingChildObjType;
    loot_tier_center2?: BuildingChildObjType;
    loot_tier_docks?: BuildingChildObjType;
    loot_tier_center_melee?: BuildingChildObjType;
    loot_tier_center_armor?: BuildingChildObjType;
    centerObject?: BuildingChildObjType;
    fortressBunker?: BuildingChildObjType;
    pillboxComplex?: BuildingChildObjType;
    warehouse1?: BuildingChildObjType;
    warehouse2?: BuildingChildObjType;
    bank?: BuildingChildObjType;
    barracks?: BuildingChildObjType;
    bridges?: BuildingChildObjType;
    northStatue?: BuildingChildObjType;
    southStatue?: BuildingChildObjType;
    eastStatue?: BuildingChildObjType;
    westStatue?: BuildingChildObjType;
    northWestObject?: BuildingChildObjType;
    northEastObject?: BuildingChildObjType;
    southWestObject?: BuildingChildObjType;
    southEastObject?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [],
        },
        terrain: {
            spawnPriority: 100,
            grass: true,
            beach: false
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(88, 88)),//center
            collider.createAabbExtents(v2.create(30, 85), v2.create(15, 15)),//center top grass
            collider.createAabbExtents(v2.create(-30, -85), v2.create(15, 15)),//center bottom grass
            collider.createAabbExtents(v2.create(85, -30), v2.create(15, 15)),//center right grass
            collider.createAabbExtents(v2.create(-85, 30), v2.create(15, 15)),//center left grass
            collider.createAabbExtents(v2.create(125, 0), v2.create(40, 18)),//bridge
            collider.createAabbExtents(v2.create(-125, 0), v2.create(40, 18)),//bridge
            collider.createAabbExtents(v2.create(0, 125), v2.create(18, 40)),//bridge
            collider.createAabbExtents(v2.create(0, -125), v2.create(18, 40)),//bridge
            collider.createAabbExtents(v2.create(0, 0), v2.create(10, 250)),//crossroad
            //north town
            collider.createAabbExtents(v2.create(-15, 210), v2.create(70, 10)),//north road
            collider.createAabbExtents(v2.create(-40, 240), v2.create(28, 16.5)),//north barn
            collider.createAabbExtents(v2.create(-100, 241), v2.create(29, 23)),//north bank
            collider.createAabbExtents(v2.create(-40, 224), v2.create(7, 5)),//north barn entrance
            collider.createAabbExtents(v2.create(30, 238), v2.create(18, 18)),//north red house
            collider.createAabbExtents(v2.create(30, 184), v2.create(20, 18)),//north lower red house
            collider.createAabbExtents(v2.create(-65, 184), v2.create(20, 18)),//north lower red house2
            collider.createAabbExtents(v2.create(75, 215), v2.create(20, 35)),//north pillbox complex rear
            collider.createAabbExtents(v2.create(112, 216), v2.create(38, 42)),//north pillbox
            collider.createAabbExtents(v2.create(155, 216), v2.create(12, 30)),//north pillbox hedgehogs
            collider.createAabbExtents(v2.create(-28, 184), v2.create(18, 18)),//north grass patch
            collider.createAabbExtents(v2.create(-96, 202), v2.create(7, 7)),
            collider.createAabbExtents(v2.create(-98, 213), v2.create(8, 4)),
            //south town
            collider.createAabbExtents(v2.create(15, -210), v2.create(70, 10)),//south road
            collider.createAabbExtents(v2.create(40, -240), v2.create(28, 16.5)),//south barn
            collider.createAabbExtents(v2.create(100, -241), v2.create(29, 23)),//south bank
            collider.createAabbExtents(v2.create(40, -224), v2.create(7, 5)),//south barn entrance
            collider.createAabbExtents(v2.create(-30, -238), v2.create(18, 18)),//south red house
            collider.createAabbExtents(v2.create(-30, -184), v2.create(20, 18)),//south lower red house
            collider.createAabbExtents(v2.create(65, -184), v2.create(20, 18)),//south lower red house2
            collider.createAabbExtents(v2.create(-75, -215), v2.create(20, 35)),//south pillbox complex rear
            collider.createAabbExtents(v2.create(-112, -216), v2.create(38, 42)),//south pillbox
            collider.createAabbExtents(v2.create(-155, -216), v2.create(12, 30)),//south pillbox hedgehogs
            collider.createAabbExtents(v2.create(28, -184), v2.create(18, 18)),//south grass patch
            collider.createAabbExtents(v2.create(96, -202), v2.create(7, 7)),
            collider.createAabbExtents(v2.create(98, -213), v2.create(8, 4)),
            //east docks
            collider.createAabbExtents(v2.create(210, 0), v2.create(45, 80)),
            //west docks
            collider.createAabbExtents(v2.create(-210, 0), v2.create(45, 80)),
        ],
        mapGroundPatches: [
            {//cross road
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(6, 250)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//north road
                bound: collider.createAabbExtents(v2.create(-15, 210), v2.create(70, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(30, 220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(40, 200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-40, 220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-55, 200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-73, 221.5), v2.create(2, 9)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-78, 228.5), v2.create(5, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-96, 202), v2.create(7, 7)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//south road
                bound: collider.createAabbExtents(v2.create(15, -210), v2.create(70, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-30, -220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-40, -200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(40, -220), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(55, -200), v2.create(2, 5)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(73, -221.5), v2.create(2, 9)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(78, -228.5), v2.create(5, 2)),
                color: params.groundTintPath || 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(96, -202), v2.create(7, 7)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//docks cross road
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(195, 6)),
                color: params.groundTintPath || 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//east docks
                bound: collider.createAabbExtents(v2.create(210, 0), v2.create(45, 80)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0,
                offsetDist: 1,
            },
            {//west docks
                bound: collider.createAabbExtents(v2.create(-210, 0), v2.create(45, 80)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0,
                offsetDist: 1,
            },
            {//north grass patch
                bound: collider.createAabbExtents(v2.create(-28, 184), v2.create(18, 18)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//south grass patch
                bound: collider.createAabbExtents(v2.create(28, -184), v2.create(18, 18)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 1,
            },
            {//center top grass
                bound: collider.createAabbExtents(v2.create(30, 85), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center bottom grass
                bound: collider.createAabbExtents(v2.create(-30, -85), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center right grass
                bound: collider.createAabbExtents(v2.create(85, -30), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center left grass
                bound: collider.createAabbExtents(v2.create(-85, 30), v2.create(15, 15)),
                color: params.groundTintGp || 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {//center concrete
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(80, 80)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0,
                offsetDist: 1,
            },
        ],
        ori: 0,
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents( v2.create(0, 0),v2.create(80, 80), ),
                        collider.createAabbExtents( v2.create(210, 0), v2.create(45, 80) ),
                        collider.createAabbExtents( v2.create(-210, 0), v2.create(45, 80) ),
                    ],
                },
            ],
            imgs: [],
        },
        mapObjects: [
            {
                type: params.centerObject || "",
                pos: v2.create(0, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(125, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.eastStatue,
                pos: v2.create(175, 0),
                scale: 2,
                ori: 2,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(-125, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.westStatue,
                pos: v2.create(-175, 0),
                scale: 2,
                ori: 0,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(0, 125),
                scale: 2,
                ori: 1,
            },
            {
                type: params.northStatue,
                pos: v2.create(0, 175),
                scale: 2,
                ori: 3,
            },
            {
                type: params.bridges || "bridge_xlg_structure_02",
                pos: v2.create(0, -125),
                scale: 2,
                ori: 1,
            },
            {
                type: params.southStatue,
                pos: v2.create(0, -175),
                scale: 2,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(75, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(75, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-75, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-75, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, 75),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(6, 75),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(0, 68),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(0, -75),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-6, -75),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(0, -68),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(80, 80),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(80, -80),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-80, 80),
                scale: 1,
                ori: 0,
            },
            {
                type: "hedgehog_01",
                pos: v2.create(-80, -80),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 50),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, -70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(83, -50),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(86, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_01",
                pos: v2.create(90, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(98, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center || "loot_tier_1",
                pos: v2.create(87, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(88, -47),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(83, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -50),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, -20),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, 70),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, 60),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-83, 50),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-86, 40),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-92, 44),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center2 || "loot_tier_1",
                pos: v2.create(-86, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(-87, 20),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(70, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(50, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(40, 85.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(18, 97),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(17, 85),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(17, 90),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(22, 87),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(22, 92),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(38, 93),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-70, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-50, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-30, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-20, 83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(70, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(50, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(30, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(20, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-70, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-50, -83),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-40, -85),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(-40, -92),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-30, -81.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_02",
                pos: v2.create(-20, -95),
                scale: 1,
                ori: 2,
            },
            {
                type: params.loot_tier_center || "loot_tier_1",
                pos: v2.create(-24, -85),
                scale: 1,
                ori: 2,
            },
            //center area
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(55, 45),
                scale: 1,
                ori: 1,
            },
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(-40, 50),
                scale: 1,
                ori: 0,
            },
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(-55, -45),
                scale: 1,
                ori: 1,
            },
            {
                type: params.warehouse1 || "warehouse_04",
                pos: v2.create(40, -50),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    case_04: 19,
                    case_12: 1,
                }),
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    "": 1,
                }),
                pos: v2.create(5, 5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(10, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(15, 2),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(14, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(10, -2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(10, -6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(5.5, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-5, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    "": 1,
                }),
                pos: v2.create(-5, -5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-10, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-15, -2),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(-14, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-10, 2.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-10, 6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(0, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    crate_10: 19,
                    crate_11: 1,
                }),
                pos: v2.create(0, 18),
                scale: 1,
                ori: 0,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(-1, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(0.5, 7),
                scale: 1,
                ori: 1,
            },
            {
                type: params.candle || "",
                pos: v2.create(-1, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(0, -23),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_scopes_sniper",
                pos: v2.create(0, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_07",
                pos: v2.create(0, -10),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_center_armor || "loot_tier_fortress_armor",
                pos: v2.create(0, -15),
                scale: 1,
                ori: 1,
            },
            {
                type: params.loot_tier_center_melee || "loot_tier_faction_fortress_melee",
                pos: v2.create(0, -19),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(11, 11),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(11, -11),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, 11),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_06: 0.08,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, -11),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, 16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, -16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, 16.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, -16.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, 22),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(11, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, 22),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_07: 0.3,
                }),
                pos: v2.create(-11, -22),
                scale: 1,
                ori: 3,
            },
            //other center objects
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.3,
                }),
                pos: v2.create(-38, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.3,
                }),
                pos: v2.create(-38, -53),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-38, -64),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.3,
                }),
                pos: v2.create(-6.5, -53),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.3,
                }),
                pos: v2.create(-6.5, -47),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.3,
                }),
                pos: v2.create(-6.5, -41),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 1,
                    container_08: 0.3,
                }),
                pos: v2.create(-6.5, -35),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-13, -58.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-26, -35),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-18, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject,
                pos: v2.create(-18, -40),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-21, -48),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_03",
                pos: v2.create(-17, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_25",
                pos: v2.create(-21, -55),
                scale: 1,
                ori: 0,
            },
            //north town area
            {
                type: params.pillboxComplex || "pillbox_complex_01",
                pos: v2.create(120, 215),
                scale: 1,
                ori: 2,
            },
            {
                type: params.bank || "bank_01",
                pos: v2.create(-100, 240),
                scale: 1,
                ori: 0,
            },
            {
                type: params.barracks || "barracks_01",//"house_red_01",
                pos: v2.create(30, 238),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(30, 185),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_01",
                pos: v2.create(-40, 238),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_02",
                pos: v2.create(-65, 185),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    outhouse_01: 5,
                    outhouse_02: 1,
                }),
                pos: v2.create(-18, 195),
                scale: 1,
                ori: 3,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-15, 186),
                scale: 1,
                ori: 3,
            },
            {
                type: "barrel_01",
                pos: v2.create(-11, 192),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-14, 177),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-14, 170),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(-35, 173),
                scale: 1,
                ori: 2,
            },
            {
                type: params.northEastObject,
                pos: v2.create(-25.5, 174),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-20.5, 172),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-25.5, 169),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-18, 179.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_25",
                pos: v2.create(-18, 176),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-40, 198),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-33, 199),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-42, 193),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-28, 186),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-30, 178),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-19, 189),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-37, 184),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(-28, 196),
                scale: 1,
                ori: 0,
            },
            //other northern town objects
            {
                type: "loot_tier_guns",
                pos: v2.create(0, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(8, 202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-10, 202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(14, 206),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(33, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(38, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-8, 220),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-8, 216),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-8, 240),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-50, 210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-55, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-60, 215),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-99, 204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-94, 204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-98, 199),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-93, 199),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-104, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(-100, 215),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(-96, 212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-92, 215),
                scale: 1,
                ori: 0,
            },
            //south town area
            {
                type: params.pillboxComplex || "pillbox_complex_01",
                pos: v2.create(-120, -215),
                scale: 1,
                ori: 0,
            },
            {
                type: params.bank || "bank_01",
                pos: v2.create(100, -240),
                scale: 1,
                ori: 2,
            },
            {
                type: params.barracks || "barracks_01",//"house_red_01",
                pos: v2.create(-30, -238),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_02",
                pos: v2.create(-30, -185),
                scale: 1,
                ori: 2,
            },
            {
                type: "barn_01",
                pos: v2.create(40, -238),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(65, -185),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    outhouse_01: 5,
                    outhouse_02: 1,
                }),
                pos: v2.create(18, -195),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(15, -186),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(11, -192),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(14, -177),
                scale: 1,
                ori: 1,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(14, -170),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_01",
                pos: v2.create(35, -173),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject,
                pos: v2.create(25.5, -174),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southEastObject,
                pos: v2.create(20.5, -172),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(25.5, -169),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(18, -179.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_25",
                pos: v2.create(18, -176),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(40, -198),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(33, -199),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(42, -193),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(28, -186),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(30, -178),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(19, -189),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(37, -184),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(28, -196),
                scale: 1,
                ori: 0,
            },
            //other southern town objects
            {
                type: "loot_tier_guns",
                pos: v2.create(0, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(-8, -202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(10, -202),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-14, -206),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-33, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-38, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(8, -220),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(8, -216),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(8, -240),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(50, -210),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(55, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(60, -215),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(99, -204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(94, -204),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(98, -199),
                scale: 1,
                ori: 0,
            },
            {
                type: params.tree || "tree_08f",
                pos: v2.create(93, -199),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(104, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(100, -215),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    tree_09: 5,
                    tree_02: 1,
                }),
                pos: v2.create(96, -212),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(92, -215),
                scale: 1,
                ori: 0,
            },
            //east docks area
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(210, 55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(190, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(230, -40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(191, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(197, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(203, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(210, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(208, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(213, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(218, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southEastObject,
                pos: v2.create(223.5, 39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northEastObject,
                pos: v2.create(223.5, 34),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(209, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(214, 23),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(220, 26),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(225, 23),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(225, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: "container_05",
                pos: v2.create(229, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(229, 25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(228, 18),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(228, 12),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(211, 18),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(211, 12),
                scale: 1,
                ori: 3,
            },
            {
                type: params.candle || "",
                pos: v2.create(195, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(190, 13),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(195, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 2,
                    crate_04: 1,
                    crate_08: 1,
                }),
                pos: v2.create(195, 17),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(190, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(171, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(169, 38),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(169, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(174, 27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(183, 26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(252, 38),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(252, 20.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(203, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(192, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(221, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(230, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(225, 71),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(228, 76),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(249, 75),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_04",
                pos: v2.create(251, 68),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(169, 71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(174.5, 77),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(174.5, 72),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_25",
                pos: v2.create(174, 68),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(174, 55),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(210, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(229, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(225, 7),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(218, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(245, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(243, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(246.5, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(246.5, -45),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(246.5, -56),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(246.5, -61),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(213.5, -21),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(213.5, -38),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(213.5, -54),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_02",
                pos: v2.create(206, -46),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(205, -42),
                scale: 1,
                ori: 1,
            },
            {
                type: params.southEastObject,
                pos: v2.create(206, -35),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(206, -30),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(208, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(208, -10),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(173.5, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(173.5, -54),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(173.5, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(173.5, -41),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(174, -76),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(235, -76),
                scale: 1,
                ori: 3,
            },
            {
                type: "shack_02",
                pos: v2.create(249, -74),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(210, -77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(207, -72),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(205, -77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(200, -77),
                scale: 1,
                ori: 2,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(190, -71),
                scale: 1,
                ori: 2,
            },
            //west docks area
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(-210, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(-190, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: params.warehouse2 || "warehouse_02",
                pos: v2.create(-230, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-191, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-197, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-203, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-210, -32),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-208, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-213, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.candle || "",
                pos: v2.create(-218, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.southWestObject,
                pos: v2.create(-223.5, -39),
                scale: 1,
                ori: 0,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-223.5, -34),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-209, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-214, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-220, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(-225, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_03: 1,
                    crate_25: 1,
                }),
                pos: v2.create(-225, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "container_05",
                pos: v2.create(-229, -33),
                scale: 1,
                ori: 2,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-229, -25),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-228, -18),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-228, -12),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-211, -18),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-211, -12),
                scale: 1,
                ori: 1,
            },
            {
                type: params.candle || "",
                pos: v2.create(-195, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-190, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-195, -12),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 2,
                    crate_04: 1,
                    crate_08: 1,
                }),
                pos: v2.create(-195, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-190, -19),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(-171, -19),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-169, -38),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(-169, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-174, -27),
                scale: 1,
                ori: 0,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-183, -26),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-252, -38),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-252, -20.5),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-203, -71),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_01",
                pos: v2.create(-192, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-221, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-230, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-225, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-228, -76),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-249, -75),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(-251, -68),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-169, -71),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-174.5, -77),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-174.5, -72),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_25",
                pos: v2.create(-174, -68),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-174, -55),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-210, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-229, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-225, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-218, -5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(-245, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-243, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-246.5, 26),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-246.5, 45),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-246.5, 56),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-246.5, 61),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-213.5, 21),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-213.5, 38),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-213.5, 54),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-206, 46),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-205, 42),
                scale: 1,
                ori: 1,
            },
            {
                type: params.northWestObject,
                pos: v2.create(-206, 35),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-206, 30),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_04",
                pos: v2.create(-208, 25),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-208, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-173.5, 26),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-173.5, 54),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-173.5, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_08",
                pos: v2.create(-173.5, 41),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-174, 76),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                    container_05: 2,
                }),
                pos: v2.create(-235, 76),
                scale: 1,
                ori: 1,
            },
            {
                type: "shack_02",
                pos: v2.create(-249, 74),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-210, 77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(-207, 72),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(-205, 77),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_04",
                pos: v2.create(-200, 77),
                scale: 1,
                ori: 2,
            },
            {
                type: params.loot_tier_docks,
                pos: v2.create(-190, 71),
                scale: 1,
                ori: 2,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createLakeComplex_01d(overrides: DeepPartial<BuildingDef>, params: {
    loot_tier_center?: BuildingChildObjType;
    loot_tier_center2?: BuildingChildObjType;
    loot_tier_docks?: BuildingChildObjType;
    loot_tier_center_melee?: BuildingChildObjType;
    groundTintGp?: number;
    groundTintPath?: number;
    concreteColor?: number;
    north_west_center_object?: BuildingChildObjType;
    north_east_center_object?: BuildingChildObjType;
    south_west_center_object?: BuildingChildObjType;
    south_east_center_object?: BuildingChildObjType;
}): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: {
            display: true,
            shapes: [
            ],
        },
        terrain: {
            spawnPriority: 100,
            grass: true,
            beach: false
        },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(15, 15)),
            collider.createAabbExtents(v2.create(22, 8), v2.create(10, 32)),
            collider.createAabbExtents(v2.create(-42, 0), v2.create(22, 40)),
            collider.createAabbExtents(v2.create(-16, 34), v2.create(30, 25)),
            collider.createAabbExtents(v2.create(-30, 60), v2.create(16, 10)),
            collider.createAabbExtents(v2.create(46, -37), v2.create(35, 7)),
            collider.createAabbExtents(v2.create(46, -64), v2.create(35, 10)),
            collider.createAabbExtents(v2.create(26, -50), v2.create(15, 10)),
            collider.createAabbExtents(v2.create(68, -50), v2.create(13, 10)),
            collider.createAabbExtents(v2.create(48, -50), v2.create(10, 10)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(22, 8), v2.create(10, 32)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-42, 0), v2.create(22, 40)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-16, 34), v2.create(30, 25)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-30, 60), v2.create(16, 10)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(46, -37), v2.create(35, 7)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(46, -64), v2.create(35, 10)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(26, -50), v2.create(15, 10)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(68, -50), v2.create(13, 10)),
                color: params.concreteColor || 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
        ],
        ori: 0,
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(22, 8), v2.create(10, 32)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(-42, 0), v2.create(22, 40)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(-16, 34), v2.create(30, 25)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(-30, 60), v2.create(16, 10)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(46, -37), v2.create(35, 7)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(46, -64), v2.create(35, 10)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(26, -50), v2.create(15, 10)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(68, -50), v2.create(13, 10)),
                    ],
                },
            ],
            imgs: [],
        },
        mapObjects: [
            {
                type: "tree_05c",
                pos: v2.create(0, 2),
                scale: 2,
                ori: 0,
                inheritOri: true,
            },
            {
                type: "case_05",
                pos: v2.create(0, -2),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            {
                type: "warehouse_04d",
                pos: v2.create(-45, 0),
                scale: 2,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(11, 16.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-11, 16.5),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(11, 22),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-11, 22),
                scale: 1,
                ori: 3,
            },
            {
                type: "crate_01",
                pos: v2.create(-29, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_18",
                pos: v2.create(-29, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_18",
                pos: v2.create(-11, 11),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            {
                type: "crate_22d",
                pos: v2.create(0, 19),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(0, 23),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(29, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    crate_01: 9,
                    crate_18: 1,
                }),
                pos: v2.create(29, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(24, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_guns",
                pos: v2.create(0, 30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(28.5, -14),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-11, 43),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-17, 43),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(-23, 60),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-28, 26.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-24, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-20, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_19d",
                pos: v2.create(-15, 32),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(-24, 27),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-24, 22.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-3.5, 38),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(0, 54),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_06",
                pos: v2.create(0, 58),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_23d",
                pos: v2.create(-38.5, 59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-38.5, 64),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-33.5, 59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-33.5, 64),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-34, 39),
                scale: 1,
                ori: 1,
            },
            {
                type: "chest_02",
                pos: v2.create(-38, 41),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({
                    crate_01: 1,
                    crate_04: 1, 
                }),
                pos: v2.create(-42.5, 41),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(16, 36),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(17, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(23, -43),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(23, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(77, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: "shack_02",
                pos: v2.create(60, -60),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(28.5, -59),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(28.5, -64),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_02d",
                pos: v2.create(33.5, -59),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(45, -66),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_03",
                pos: v2.create(49.5, -60),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_03",
                pos: v2.create(49, -63.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(34, -39),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_01",
                pos: v2.create(56, -39),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_01",
                pos: v2.create(61, -37),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(60, -41.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_06",
                pos: v2.create(39, -37),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_04",
                pos: v2.create(61, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(70, -71),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_06",
                pos: v2.create(46, -49),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createFortressBunkerVault(
    overrides: DeepPartial<BuildingDef>, 
    params: {
        statue?: BuildingChildObjType;
        randomObj?: BuildingChildObjType;
        melee?: BuildingChildObjType;
        case?: BuildingChildObjType;
    },
): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        terrain: { grass: true, beach: false },
        zIdx: 2,
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(21.30, 13),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 2.75,
                linger: 0.5,
                fadeRate: 6,
            },
            imgs: [
                {
                    sprite: "map-bunker-fortress-vault-ceiling-01.img", //"map-building-reserve-vault-ceiling-01.img",
                    pos: v2.create(-1.75, 0),
                    scale: 1,
                    alpha: 1,
                    tint: 0x5f5f5f,
                },
            ],
        },
        mapObjects: [
            //vault contents
            {
                type: params.statue || "statue_top_05",
                pos: v2.create(-10, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "deposit_box_04",
                pos: v2.create(-12.7, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "deposit_box_04",
                pos: v2.create(-12.7, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(-2.9, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(2.3, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(12.3, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(17.6, -13.75),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(-2.9, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(2.3, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(12.3, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ deposit_box_05: 1, deposit_box_02: 3 }),
                pos: v2.create(17.6, 13.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(6.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(11, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: params.randomObj || "pot_06",
                pos: v2.create(3, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(2, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: params.randomObj || "pot_06",
                pos: v2.create(6, 8.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(6.5, -6.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(15, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(14, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: params.randomObj || "pot_06",
                pos: v2.create(11, -6),
                scale: 1,
                ori: 0,
            },
            {
                type: params.randomObj || "pot_06",
                pos: v2.create(-8.5, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_05",
                pos: v2.create(-5, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "chest_02",
                pos: v2.create(-1.5, -7),
                scale: 0.9,
                ori: 1,
            },
            {
                type: "crate_05",
                pos: v2.create(-11, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: params.melee || "loot_tier_barn_melee",
                pos: v2.create(-5, 6),
                scale: 1,
                ori: 0,
            },
            {
                type: params.case || "case_11",
                pos: v2.create(-18.75, 11.25),
                scale: 1,
                ori: 0,
            },
            {
                type: params.case || "case_11",
                pos: v2.create(-18.75, -11.25),
                scale: 1,
                ori: 2,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(-19.5, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "mil_crate_04",
                pos: v2.create(-19.5, -5),
                scale: 1,
                ori: 1,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}


function createFactionSnowCampsite(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
    },
): BuildingDef { 
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: {
            grass: true,
            beach: false,
            spawnPriority: 10,
        },
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 20)],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(6.5, 5.5)),
                color: params.groundTintDk || 0xd6d6d6,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "snow", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        occupiedEmitters: [
            {
                type: "campfire_smoke",
                pos: v2.create(0, 0),
                rot: 0,
                scale: 1,
                layer: 0,
                parentToCeiling: true,
            },
        ],
        healRegions: [
            {
                collision: collider.createCircle(v2.create(0, 0), 12),
                healRate: 2,
            },
        ],
        mapObjects: [
            {
                type: "campfire_01",
                pos: v2.create(0.0, 0.0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 4, barrel_01: 1 }),
                pos: v2.create(11.0, 5.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ barrel_02: 4, barrel_01: 1 }),
                pos: v2.create(13.0, 1.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ barrel_02: 4, barrel_01: 1 }),
                pos: v2.create(-15.0, -6.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_03: 4, crate_03x: 1 }),
                pos: v2.create(-11.0, -9.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01x",
                pos: v2.create(-15.0, -10.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_09",
                pos: v2.create(6.0, 6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-6.0, 6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(6.0, -6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-6.0, -6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(8.0, 0.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-8.0, 0.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(0.0, 8.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(0.0, -8.0),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createFactionSnowCampsite2(
    overrides: DeepPartial<BuildingDef>,
    params: {
        groundTintLt?: number;
        groundTintDk?: number;
    },
): BuildingDef { 
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: {
            grass: true,
            beach: false,
            spawnPriority: 10,
        },
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 20)],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(6.5, 5.5)),
                color: params.groundTintDk || 0xd6d6d6,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [{ type: "snow", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        occupiedEmitters: [
            {
                type: "campfire_smoke",
                pos: v2.create(0, 0),
                rot: 0,
                scale: 1,
                layer: 0,
                parentToCeiling: true,
            },
        ],
        healRegions: [
            {
                collision: collider.createCircle(v2.create(0, 0), 12),
                healRate: 2,
            },
        ],
        mapObjects: [
            {
                type: "campfire_01",
                pos: v2.create(0.0, 0.0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ barrel_02: 4, barrel_01: 1 }),
                pos: v2.create(11.0, 5.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ barrel_02: 4, barrel_01: 1 }),
                pos: v2.create(13.0, 1.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_10c",
                pos: v2.create(-11.0, -9.0),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "tree_09",
                pos: v2.create(6.0, 6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-6.0, 6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(6.0, -6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-6.0, -6.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(8.0, 0.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(-8.0, 0.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(0.0, 8.0),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_09",
                pos: v2.create(0.0, -8.0),
                scale: 1,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createStatueLargeUnderground(overrides: DeepPartial<BuildingDef>, params: { crate: string, case: string }): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: false, color: 0x665a4e, scale: 1 },
        terrain: { grass: true, beach: false },
        zIdx: 0,
        floor: {
            surfaces: [
                {
                    type: "bunker",
                    collision: [
                        collider.createAabbExtents(v2.create(0, -4.5), v2.create(10, 9)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-statue-chamber-floor-01a.img",
                    pos: v2.create(-0.15, -4.6),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-bunker-egg-chamber-floor-01b.img",
                    pos: v2.create(0, 9.24),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, -4.5),
                        v2.create(10, 9),
                    ),
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-egg-chamber-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            vision: { dist: 5, width: 3 },
        },
        mapObjects: [
            {
                type: "concrete_wall_ext_6",
                pos: v2.create(0, 11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_8",
                pos: v2.create(-3.5, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_8",
                pos: v2.create(3.5, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_4",
                pos: v2.create(-7, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_4",
                pos: v2.create(7, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_20",
                pos: v2.create(-10.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_20",
                pos: v2.create(10.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_24",
                pos: v2.create(0, -14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(-2, 5),
                scale: 1,
                ori: 3,
            },
            {
                type: params.crate,
                pos: v2.create(0, -4.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.case,
                pos: v2.create(0, -11),
                scale: 1,
                ori: 2,
                inheritOri: true,
            },
            {
                type: "barrel_01",
                pos: v2.create(-7, -11),
                scale: 0.9,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

function createStatueLargeUnderground2(overrides: DeepPartial<BuildingDef>, params: { crate: string, case: string }): BuildingDef {
    const baseDef: BuildingDef = {
        type: "building",
        map: { display: false, color: 0x665a4e, scale: 1 },
        terrain: { grass: true, beach: false },
        zIdx: 0,
        floor: {
            surfaces: [
                {
                    type: "bunker",
                    collision: [
                        collider.createAabbExtents(v2.create(0, -4.5), v2.create(10, 9)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-statue-chamber-floor-01a.img",
                    pos: v2.create(-0.15, -4.6),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-bunker-egg-chamber-floor-01b.img",
                    pos: v2.create(0, 9.24),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, -4.5),
                        v2.create(10, 9),
                    ),
                },
            ],
            imgs: [
                {
                    sprite: "map-bunker-egg-chamber-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            vision: { dist: 5, width: 3 },
        },
        mapObjects: [
            {
                type: "concrete_wall_ext_6",
                pos: v2.create(0, 11.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_8",
                pos: v2.create(-3.5, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_8",
                pos: v2.create(3.5, 8),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_4",
                pos: v2.create(-7, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_4",
                pos: v2.create(7, 5.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "metal_wall_ext_thicker_20",
                pos: v2.create(-10.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_20",
                pos: v2.create(10.5, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "metal_wall_ext_thicker_24",
                pos: v2.create(0, -14.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_02",
                pos: v2.create(-2, 5),
                scale: 1,
                ori: 3,
            },
            {
                type: params.crate,
                pos: v2.create(0, -4.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: params.case,
                pos: v2.create(0, -11),
                scale: 1,
                ori: 2,
                inheritOri: true,
            },
            {
                type: "barrel_01",
                pos: v2.create(-7, -11),
                scale: 0.9,
                ori: 0,
            },
        ],
    };
    return util.mergeDeep(baseDef, overrides);
}

export const ModeBuildingDefs: Record<string, BuildingDef> = {
    // Beach

    hut_01bh: createHut({}, {
        specialLoot: randomObstacleType({ pot_01: 1, barrel_05: 2, "": 1 }),
    }),

    hut_04: createLargeHut({}),

    mansion_03: createMansion({}, {
        tree: "tree_interior_01bh",
        tree_scale: 0.9,
        porch_01: "bush_03",
        bush: "bush_03",
    }),

    mansion_cellar_03: createMansionCellar({}, {
        mid_obs_01: "barrel_05",
    }),

    // Cobalt

    teahouse_complex_01cb: createTeaHouseComplex({}, {
        grass_color: 0x414c58,
        tea_house: "teahouse_01",
        tree_small: "tree_01cb",
        tree_large: "tree_01cb",
    }),

    pillbox_01cb: createPillbox_01({},{
        skin: "loot_tier_armor"
    }),
    pillbox_bunker_01cb: createPillbox_01Bunker({},{
        melee: "loot_tier_barn_melee",
        vault: randomObstacleType({ 
            pillbox_bunker_vault_01: 3,
            pillbox_bunker_vault_02: 3,
            pillbox_bunker_vault_03: 2,
            pillbox_bunker_vault_04: 1.5,
            pillbox_bunker_vault_05: 2,
            pillbox_bunker_vault_08: 0.25,
        }),
    }),
    pillbox_bunker_vault_08: createPillbox_01BunkerVault({}, {
        hiddenRoomCenter: "class_shell_03",
    }),
    pillbox_complex_01cb: createPillboxComplex_01 ({}, {
        groundTintLt: 0x485462,
        groundTintDk: 0x404B58,
        pillbox: "pillbox_structure_01cb",
        cache: "cache_01cb",
        tree: "tree_01cb",
    }),
    pillbox_02cb: createPillbox_02({},{
        skin: "loot_tier_armor"
    }),
    pillbox_complex_02cb: createPillboxComplex_02 ({}, {
        groundTintLt: 0x485462,
        groundTintDk: 0x404B58,
        pillbox: "pillbox_structure_02cb",
        cache: "cache_01cb",
        tree: "tree_01cb",
    }),

    // Desert
    archway_01: {
        type: "building",
        map: { display: true, color: 0x773b1a, scale: 1 },
        terrain: { grass: true, beach: false },
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(10, 1)),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: {
            zoomRegions: [],
            collision: [collider.createAabbExtents(v2.create(0, 0), v2.create(10.5, 2))],
            imgs: [
                {
                    sprite: "map-building-archway-ceiling-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
            destroy: {
                wallCount: 1,
                particle: "archwayBreak",
                particleCount: 15,
                residue: "map-archway-res-01.img",
            },
        },
        mapObjects: [
            {
                type: "archway_column_1",
                pos: v2.create(-10, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "archway_column_1",
                pos: v2.create(10, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    bank_01b: createBank({}, { vault: "vault_01b" }),
    vault_01b: createBankVault({}, {
        gold_box: 9,
        floor_loot: "loot_tier_stonehammer",
    }),
    barn_basement_floor_01d: createBarnBasement({
        basement: "barn_basement_floor_02d",
    }),
    barn_basement_floor_02d: {
        type: "building",
        map: { display: false, color: 0x665a4e, scale: 1 },
        terrain: { grass: true, beach: false },
        zIdx: 0,
        floor: {
            surfaces: [
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-barn-basement-floor-02.img",
                    pos: v2.create(-2, -0.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-1, -1),
                        v2.create(5, 6),
                    ),
                },
            ],
            imgs: [
                {
                    sprite: "map-building-barn-basement-ceiling-02.img",
                    pos: v2.create(-1.4, 0),
                    scale: 1,
                    alpha: 1,
                    tint: 0x5e574b,
                },
            ],
        },
        mapObjects: [
            {
                type: "chest_04d",
                pos: v2.create(-1, -0.5),
                scale: 1,
                ori: 1,
            },
        ],
    },
    barn_02d: createBarn({
        map: { displayType: "barn_01" },
    }, {
        bonus_room: "barn_basement_structure_01d",
        bonus_door: "",
    }),
    desert_town_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(65, 102)),
            collider.createAabbExtents(v2.create(0, 0), v2.create(20, 120)),
            collider.createAabbExtents(v2.create(-60, 40), v2.create(10, 5)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(60, 95)),
                color: 0xc3842a,
                roughness: 0.1,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(10, 96)),
                color: 0x8f611f,
                roughness: 0.1,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-33, 40), v2.create(27, 5)),
                color: 0x8f611f,
                roughness: 0.1,
                offsetDist: 1,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(55, 25)),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "archway_01",
                pos: v2.create(0, 95),
                scale: 1,
                ori: 0,
            },
            {
                type: "archway_01",
                pos: v2.create(0, -95),
                scale: 1,
                ori: 0,
            },
            {
                type: "police_01",
                pos: v2.create(40, -50),
                scale: 1,
                ori: 3,
            },
            {
                type: "cabin_01",
                pos: v2.create(37, 20),
                scale: 1,
                ori: 3,
            },
            {
                type: "cabin_01",
                pos: v2.create(35, 70),
                scale: 1,
                ori: 3,
            },
            {
                type: "barn_01",
                pos: v2.create(-34, -60),
                scale: 1,
                ori: 3,
            },
            {
                type: "bank_01b",
                pos: v2.create(-35, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "saloon_structure_01",
                pos: v2.create(-35, 70),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(5, 76),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-6.75, 71),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-6.75, 67),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-50, 42),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-4, 44),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-1.5, 46.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "crate_18",
                pos: v2.create(0.25, 42),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(-21, 31.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-15, 31.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(13, 34),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(7, 8),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(-7.25, -12.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-7.25, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: "crate_18",
                pos: v2.create(2.5, -56.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(-1.5, -59),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(1.5, -61),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-5.5, -74),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(7.5, -82),
                scale: 1,
                ori: 0,
            },
        ],
    },
    desert_town_02: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, -3), v2.create(82, 60)),
            collider.createAabbExtents(v2.create(0, 0), v2.create(85, 15)),
            collider.createAabbExtents(v2.create(-7, -51), v2.create(68, 38)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, -3), v2.create(80, 55)),
                color: 0xc3842a,
                roughness: 0.075,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(81, 10)),
                color: 0x8f611f,
                roughness: 0.025,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-7, -25), v2.create(7.5, 25)),
                color: 0x8f611f,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(13, 25), v2.create(7.5, 27)),
                color: 0x8f611f,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(67, -30), v2.create(5, 29)),
                color: 0x8f611f,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-51, -18), v2.create(14.5, 6.5)),
                color: 0x51321e,
                roughness: 0,
                offsetDist: 1,
                useAsMapShape: false,
            },
            {
                bound: collider.createAabbExtents(v2.create(-51, -18), v2.create(13.75, 5.75)),
                color: 0x7ba865,
                roughness: 0,
                offsetDist: 1,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
            ],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            // Large Structures
            {
                type: "archway_01",
                pos: v2.create(80, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "archway_01",
                pos: v2.create(-80, 0),
                scale: 1,
                ori: 1,
            },
            {
                type: "archway_01",
                pos: v2.create(13, 52),
                scale: 1,
                ori: 0,
            },
            {
                type: "reserve_structure_01",
                pos: v2.create(-7, -50),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({ house_red_01: 1, house_red_02: 1, cabin_01: 1 }),
                pos: v2.create(-55, 29),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ house_red_01: 1, house_red_02: 1 }),
                pos: v2.create(-15, 33),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_01",
                pos: v2.create(50, 29),
                scale: 1,
                ori: 2,
            },

            // Reserve Accessories
            {
                type: "outhouse_01",
                pos: v2.create(60.5, -43),
                scale: 1,
                ori: 1,
            },
            {
                type: "outhouse_01",
                pos: v2.create(59, -53),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-60, -17),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-51, -18.75),
                scale: 1.1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_13: 1, tree_14: 1 }),
                pos: v2.create(-42, -17.75),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_05",
                pos: v2.create(-56, -21),
                scale: 1,
                ori: 0,
            },
            {
                type: "bush_03",
                pos: v2.create(-47, -15),
                scale: 1,
                ori: 0,
            },

            // Misc. Objects
            {
                type: "barrel_01",
                pos: v2.create(73, -26),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(73, -22),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(-32, 10),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_01",
                pos: v2.create(-25.5, 10),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(50, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(63, 8),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(67.5, 8),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(3, 13),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_01",
                pos: v2.create(17.5, 38),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-71, -7.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-60, 7.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-60, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_18",
                pos: v2.create(13.5, 1.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_01",
                pos: v2.create(9, -1),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(12.5, -3),
                scale: 0.9,
                ori: 0,
            },
        ],
    },
    oasis_01: createOasis({}, {}),
    river_town_02: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        oris: [0, 1],
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(61, -3), v2.create(24, 21)),
            collider.createAabbExtents(v2.create(46, -36), v2.create(6, 14)),
            collider.createAabbExtents(v2.create(-68, 0), v2.create(27, 8)),
            collider.createAabbExtents(v2.create(0, 0), v2.create(14, 14)),
            collider.createAabbExtents(v2.create(-80, 32), v2.create(4, 4)),
            collider.createAabbExtents(v2.create(-16, 13), v2.create(5, 2.5)),
            collider.createAabbExtents(v2.create(16, -13), v2.create(5, 2.5)),
            collider.createAabbExtents(v2.create(-76.5, 19.5), v2.create(2.5, 2.5)),
            collider.createAabbExtents(v2.create(-62, -18), v2.create(2.5, 2.5)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(-5, 0), v2.create(70, 6)),
                color: 0x924514,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-71, 10), v2.create(2, 9)),
                color: 0x924514,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-76, 19), v2.create(10.5, 8)),
                color: 0x924514,
                roughness: 0.1,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-57, -10), v2.create(2, 9)),
                color: 0x924514,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-63, -19),
                    v2.create(11.5, 8.5),
                ),
                color: 0x924514,
                roughness: 0.1,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(14, 10)),
                color: 0x804018,
                roughness: 0.3,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(9, 22)),
                color: 0x804018,
                roughness: 0.3,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(4, 33)),
                color: 0x804018,
                roughness: 0.3,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(61, -3), v2.create(22, 19)),
                color: 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(45, -34),
                    v2.create(5.75, 14),
                ),
                color: 0x3a3a3a,
                roughness: 0.15,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(69, -10), v2.create(4, 3.75)),
                color: 0xdfa757,
                roughness: 0.2,
                offsetDist: 1,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(v2.create(61, -3), v2.create(22, 19)),
                        collider.createAabbExtents(
                            v2.create(45, -34),
                            v2.create(5.75, 14),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-complex-warehouse-floor-05.img",
                    pos: v2.create(81, 10),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "stone_06",
                pos: v2.create(-16, 13),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            {
                type: "stone_06",
                pos: v2.create(16, -13),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-68, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 4 }),
                pos: v2.create(-85, 1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 4 }),
                pos: v2.create(-90, -1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "statue_structure_03",
                pos: v2.create(-50, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-80, 32),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 4 }),
                pos: v2.create(-76.5, 19.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 4 }),
                pos: v2.create(-62, -18),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "statue_structure_04",
                pos: v2.create(50, 0),
                scale: 1,
                ori: 2,
            },
            {
                type: "tree_06",
                pos: v2.create(69, -10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(74.5, -0.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(79.5, 0.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(85, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: "tree_05c",
                pos: v2.create(0, 2),
                scale: 2,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "case_05",
                pos: v2.create(0, -2),
                scale: 1,
                ori: 0,
                inheritOri: true,
            },
        ],
    },
    reserve_01: createReserve({}),
    reserve_basement_01: createReserveBasement({}),
    reserve_armory_01: createReserveArmory({}),
    reserve_security_01: createReserveSecurity({}),
    reserve_vault_01: createReserveVault({}),
    saloon_01: {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(0, 0),
                        v2.create(20.5, 20.5),
                    ),
                    color: 0x50240e,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-1, 1),
                        v2.create(19, 19),
                    ),
                    color: 0x422e2a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-3, 3),
                        v2.create(17, 17),
                    ),
                    color: 0x262220,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(-23.5, 1),
                        v2.create(3, 2),
                    ),
                    color: 0x352f2b,
                },
            ],
        },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(22.5, 22.5)),
        ],
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "house",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(0, 0),
                            v2.create(20.5, 20.5),
                        ),
                        collider.createAabbExtents(v2.create(-23.5, 1), v2.create(3, 2)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-saloon-floor-01.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-saloon-ceiling-02.img",
                    pos: v2.create(-23.5, 1),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-1, 1),
                        v2.create(19, 19),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(1, -1),
                        v2.create(21.5, 21.5),
                    ),
                },
            ],
            vision: {
                dist: 5.5,
                width: 2.75,
                linger: 0.5,
                fadeRate: 6,
            },
            damage: { obstacleCount: 1 },
            imgs: [
                {
                    sprite: "map-building-saloon-ceiling-01.img",
                    pos: v2.create(0, 0),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-saloon-ceiling-02.img",
                    pos: v2.create(-23.5, 1),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-chimney-01.img",
                    pos: v2.create(-3, 3),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    removeOnDamaged: true,
                },
            ],
        },
        occupiedEmitters: [
            {
                type: "cabin_smoke_parent",
                pos: v2.create(0, 0),
                rot: 0,
                scale: 1,
                layer: 0,
                parentToCeiling: true,
            },
        ],
        puzzle: {
            name: "saloon",
            completeUseType: "saloon_door_secret",
            completeOffDelay: 1,
            completeUseDelay: 2,
            errorResetDelay: 1,
            pieceResetDelay: 10,
            sound: {
                fail: "door_error_01",
                complete: "piano_02",
            },
        },
        mapObjects: [
            {
                type: "wood_perm_wall_ext_17",
                pos: v2.create(-20, 11),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_5",
                pos: v2.create(-23, 3),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_5",
                pos: v2.create(-26, 1),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_5",
                pos: v2.create(-22, 1),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_5",
                pos: v2.create(-23, -1),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_14",
                pos: v2.create(-20, -7.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_35",
                pos: v2.create(-3, 20),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_6",
                pos: v2.create(-16.5, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_01",
                pos: v2.create(-12, -14.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_7",
                pos: v2.create(-7, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_window_01",
                pos: v2.create(-2, -14.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_7",
                pos: v2.create(3, -14),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_6",
                pos: v2.create(14, 16.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(14.25, 12),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_7",
                pos: v2.create(14, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_window_01",
                pos: v2.create(14.25, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_7",
                pos: v2.create(14, -3),
                scale: 1,
                ori: 0,
            },
            {
                type: "saloon_bar_back_large",
                pos: v2.create(-18.75, 7.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "saloon_door_secret",
                pos: v2.create(-18.75, 2.5),
                scale: 1,
                ori: 2,
            },
            {
                type: "saloon_bar_back_small",
                pos: v2.create(-18.75, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: "bottle_01",
                pos: v2.create(-18.75, 11.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-18.75, 10),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-18.75, 9),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-18.75, 6),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-18.75, 5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-18.75, 3.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_02v",
                pos: v2.create(-18.75, -1.75),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "violet",
            },
            {
                type: "saloon_bar_large",
                pos: v2.create(-11, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "saloon_bar_small",
                pos: v2.create(-14.5, -4),
                scale: 1,
                ori: 1,
            },
            {
                type: "bottle_01",
                pos: v2.create(-10.75, 11),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_02r",
                pos: v2.create(-11, 8),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "red",
            },
            {
                type: "bottle_01",
                pos: v2.create(-11, 6.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-10.75, 5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-11, 1.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-10.75, -1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_02b",
                pos: v2.create(-11, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "blue",
            },
            {
                type: "bottle_01",
                pos: v2.create(-13, -4),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-15, -4.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "bottle_01",
                pos: v2.create(-16.5, -4),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "barrel_02",
                pos: v2.create(-17.5, 17.5),
                scale: 1,
                ori: 0,
                puzzlePiece: "barrel",
            },
            {
                type: "piano_01",
                pos: v2.create(-18, -9.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_1",
                pos: v2.create(-16, -9.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    gun_mount_01: 100,
                    gun_mount_02: 10,
                }),
                pos: v2.create(-0.5, 18.75),
                scale: 1,
                ori: 0,
                puzzlePiece: "gun",
            },
            {
                type: "barrel_02",
                pos: v2.create(-3, -7),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(-0.5, -4.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "stove_02",
                pos: v2.create(-3, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "bottle_02g",
                pos: v2.create(7.25, 10.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "green",
            },
            {
                type: "table_03",
                pos: v2.create(7.25, 10.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "table_03",
                pos: v2.create(7.25, 0.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "bottle_02i",
                pos: v2.create(12.5, 4.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "indigo",
            },
            {
                type: "crate_01",
                pos: v2.create(11, 17),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "bottle_02y",
                pos: v2.create(8, 18.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "yellow",
            },
            {
                type: "crate_01",
                pos: v2.create(-23, 11.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "bush_01",
                pos: v2.create(-23.5, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-23, -5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "saloon_column_1",
                pos: v2.create(-19.5, -17.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(-10, -16.5),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "bottle_02o",
                pos: v2.create(3.75, -17.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
                puzzlePiece: "orange",
            },
            {
                type: "saloon_column_1",
                pos: v2.create(5.5, -17.5),
                scale: 1,
                ori: 0,
                puzzlePiece: "column",
            },
            {
                type: "saloon_column_1",
                pos: v2.create(17.5, 19.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(16.5, 9),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "saloon_column_1",
                pos: v2.create(17.5, -5.5),
                scale: 1,
                ori: 0,
            },
        ],
    },
    saloon_cellar_01: {
        type: "building",
        map: { display: false, color: 0x665a4e, scale: 1 },
        terrain: { grass: true, beach: false },
        zIdx: 1,
        floor: {
            surfaces: [
                {
                    type: "brick",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(15, 9)),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-building-saloon-cellar-01.img",
                    pos: v2.create(0, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(v2.create(0, 0), v2.create(15, 9)),
                },
            ],
            imgs: [
                {
                    sprite: "",
                    pos: v2.create(-2, 3.5),
                    scale: 1,
                    alpha: 1,
                    tint: 0x5f5f5f,
                },
            ],
            vision: { dist: 7, width: 3 },
        },
        mapObjects: [
            {
                type: "wood_perm_wall_ext_thicker_18",
                pos: v2.create(-8, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_5",
                pos: v2.create(1.5, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_thicker_12",
                pos: v2.create(-4.5, 4),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_thicker_13",
                pos: v2.create(-16, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_thicker_8",
                pos: v2.create(-13.5, -6),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_thicker_7",
                pos: v2.create(-8, -8),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_thicker_13",
                pos: v2.create(0, -10),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_thicker_7",
                pos: v2.create(8, -8),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_thicker_8",
                pos: v2.create(13.5, -6),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_thicker_13",
                pos: v2.create(16, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_thicker_10",
                pos: v2.create(12.5, 10),
                scale: 1,
                ori: 1,
            },
            {
                type: "wood_perm_wall_ext_thicker_6",
                pos: v2.create(9, 5.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "wood_perm_wall_ext_thicker_21",
                pos: v2.create(0, 1),
                scale: 1,
                ori: 1,
            },
            {
                type: "loot_tier_saloon",
                pos: v2.create(0, -4),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_04",
                pos: v2.create(-3, -8.03),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_04",
                pos: v2.create(0, -8.03),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_04",
                pos: v2.create(3, -8.03),
                scale: 1,
                ori: 2,
            },
            {
                type: "recorder_04",
                pos: v2.create(12.5, 6.5),
                scale: 1,
                ori: 0,
            },
        ],
    },
    statue_building_04: createStatue({}, { statue: "statue_04" }),
    statue_underground_04: createStatueLargeUnderground2({}, { crate: "crate_22d", case: "case_04" }),
    statue_building_03: createStatue({}, { statue: "statue_03" }),
    statue_underground_03: createStatueLargeUnderground({}, { crate: "crate_02d", case: "case_04" }),
    warehouse_03d: createWarehouse3({}, {
        specialLoot: "case_08d",
    }),

    // Jungle
    military_structure_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [],
        mapGroundPatches: [],
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({ 
                    airbase_01: 1,
                    army_base_01: 2,
                }),
                pos: v2.create(0, 95),
                scale: 1,
                ori: 0,
            },
        ],
    },
    jungle_patch_01: createJunglePatch({
        terrain: { grass: true, beach: false, spawnPriority: 2 },
    }, {}),

    jungle_patch_02: createJunglePatch({
        terrain: { grass: true, beach: false, spawnPriority: 2 },
    }, {
        tree_small: "tree_08ju",
        tree_large: "tree_08ju_large",
    }),
    jungle_lake_patch_01: createJungleLakePatch({}, {
        tree_small: "tree_08ju",
        tree_large: "tree_08ju_large",
        specialCrate: "crate_27",
    }),
    clearing_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false, spawnPriority: 2 },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(8, 8)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "loot_tier_1",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    grove_01: createGrove_01({}, {
        grass_color: 0x0C9300,
        crate: "crate_01",
        specialCrate: "crate_27",
    }),
    grove_02: createGrove_02({}, {
        groundTintLt: 0x0C9300,
        groundTintDk: 0x0B8200,
        specialCrate: "crate_27",
    }),
    village_01: createVillage_01({}, {
        grass_color: 0x0C9300,
        path_color: 0x5D3A10,
    }),
    village_02: createVillage_02({}, {
        path_color: 0x5D3A10,
    }),
    airbase_01: createAirbase({}, {}),
    army_base_01: createArmyBase({}, {
        groundTintDk: 0x5D3A10,
        barracks: "barracks_02",
        pillbox: "pillbox_structure_02ju",
    }),
    hanger_01: createHanger({}, {}),
    landing_site_01: createLandingSite({}, {}),
    barracks_02: createBarracks_02({}, {
        crate: "crate_27",
        skin: "loot_tier_outfits"
    }),
    house_red_03: createHouseRed3({}, {
        stand: "stand_01"
    }),
    village_hut_01: createVillageHut({}, {}),
    pillbox_bunker_01ju: createPillbox_01Bunker({},{
        melee: "loot_tier_barn_melee",
        vault: randomObstacleType({ 
            pillbox_bunker_vault_01: 3,
            pillbox_bunker_vault_02ju: 3,
            pillbox_bunker_vault_03ju: 2,
            pillbox_bunker_vault_04ju: 1.5,
            pillbox_bunker_vault_05: 2,
            pillbox_bunker_vault_09: 1.5,
        }),
    }),
    pillbox_bunker_vault_02ju: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_katanas",
        hiddenRoom2: "loot_tier_flare_gun_pillbox",
    }),
    pillbox_bunker_vault_03ju: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_katanas",
        hiddenRoom2: "case_03",
    }),
    pillbox_bunker_vault_04ju: createPillbox_01BunkerVault({}, {
        hiddenRoomCenter: "stone_05",
    }),
    pillbox_bunker_vault_09: createPillbox_01BunkerVault({}, {
        hiddenRoom2: "case_13",
    }),
    pillbox_02ju: createPillbox_02({},{
        skin: "loot_tier_outfits"
    }),

    // Remnant
    faction_fortress_01d: createFactionFortressDesert({}, {
        north_west_center_object: "crate_19d",
        north_east_center_object: "crate_23d",
        south_west_center_object: "crate_02d",
        south_east_center_object: "crate_22d",
    }),

    lake_complex_01d: createLakeComplex_01d({}, {}),

    // Faction

    river_town_01: {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(70.75, 0.5),
                        v2.create(30, 54.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(77.5, 64),
                        v2.create(23, 10),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(111, -29.5),
                        v2.create(10.5, 24.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(50, 0),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
            ],
        },
        terrain: {
            bridge: { nearbyWidthMult: 1 },
            spawnPriority: 100,
        },
        bridgeLandBounds: [
            collider.createAabbExtents(v2.create(-41, 0), v2.create(6, 10)),
            collider.createAabbExtents(v2.create(41, 0), v2.create(6, 10)),
            collider.createAabbExtents(v2.create(81, 0), v2.create(40, 54)),
            collider.createAabbExtents(v2.create(78, 64), v2.create(23, 10)),
            collider.createAabbExtents(v2.create(-76, -22), v2.create(36, 24)),
            collider.createAabbExtents(v2.create(-72, 22), v2.create(27, 25)),
        ],
        bridgeWaterBounds: [collider.createAabbExtents(v2.create(0, 0), v2.create(5, 5))],
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(71, 0), v2.create(31, 56)),
            collider.createAabbExtents(v2.create(77, 65), v2.create(24, 10)),
            collider.createAabbExtents(v2.create(112, -30), v2.create(10, 26)),
            collider.createAabbExtents(v2.create(106, 19.5), v2.create(8, 7.25)),
            collider.createAabbExtents(v2.create(-71, 32), v2.create(27, 15)),
            collider.createAabbExtents(v2.create(-71, 16), v2.create(8, 6)),
            collider.createAabbExtents(v2.create(-75, -34), v2.create(40, 19)),
            collider.createAabbExtents(v2.create(-57, -10), v2.create(5, 11)),
            collider.createAabbExtents(v2.create(-86, -10), v2.create(5, 11)),
            collider.createAabbExtents(v2.create(-21, 0), v2.create(100, 8)),
            collider.createAabbExtents(v2.create(-109, 30), v2.create(7, 7.25)),
            collider.createAabbExtents(v2.create(0, 0), v2.create(40, 15)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(-20, 0), v2.create(100, 6)),
                color: 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-71, 10), v2.create(2, 9)),
                color: 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-57, -10), v2.create(2, 9)),
                color: 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-109, 30),
                    v2.create(6, 6.25),
                ),
                color: 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-86, -10), v2.create(2, 9)),
                color: 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(106, 19.5),
                    v2.create(7, 6.25),
                ),
                color: 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(70.75, 0.5),
                            v2.create(30, 54.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(77.5, 64),
                            v2.create(23, 10),
                        ),
                        collider.createAabbExtents(
                            v2.create(111, -29.5),
                            v2.create(10.5, 24.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-complex-warehouse-floor-04.img",
                    pos: v2.create(81, 10),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        // HACK: used to define a region that counts as "river town" for quests
        goreRegion: collider.createAabbExtents(v2.create(0, 10), v2.create(125, 70)),
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        mapObjects: [
            {
                type: "bridge_xlg_structure_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_01",
                pos: v2.create(-71, 30),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_01",
                pos: v2.create(-56, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(-96, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-68, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 3 }),
                pos: v2.create(-85, 1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 3 }),
                pos: v2.create(-90, -1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_02f",
                pos: v2.create(-106.5, 32.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(-111.25, 32.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-108, 27.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_structure_01",
                pos: v2.create(-50, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(51, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: "shack_02",
                pos: v2.create(47, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "warehouse_02",
                pos: v2.create(78, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(95, 44),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_structure_02",
                pos: v2.create(50, 0),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(74.5, -0.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(79.5, 0.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(106, 22),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(104.5, 17.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_22",
                pos: v2.create(109.25, 17.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(85, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(47, -20),
                scale: 1,
                ori: 2,
            },
            {
                type: "warehouse_02",
                pos: v2.create(86, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(72, -47),
                scale: 1,
                ori: 1,
            },
        ],
    },
    statue_structure_01: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    statue_structure_02: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_02",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    warehouse_01f: createWarehouse({}, {
        topLeftObs: "crate_01",
        topRightObs: "crate_01",
        botRightObs: "crate_01",
        ignoreMapSpawnReplacement: false,
    }),

    // winter factions

    warehouse_01fx: createWarehouse({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-warehouse-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(7.5, 5),
                    scale: 0.9,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-8.5, 4),
                    scale: 0.9,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(22.25, 11.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-22.25, -11.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
    }, {
        topLeftObs: "crate_01",
        topRightObs: "crate_01",
        botRightObs: "crate_01",
        ignoreMapSpawnReplacement: false,
    }),

    // Multi Faction
    faction_fortress_01: createFactionFortress({}, {
        fortress_bunker: "bunker_structure_11",
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        south_statue: "statue_structure_red",
        east_statue: "statue_structure_blue",
        west_statue: "statue_structure_green",
        north_statue: "statue_structure_orange",
        north_west_center_object: "crate_19f",
        north_east_center_object: "crate_23f",
        south_west_center_object: "crate_02f",
        south_east_center_object: "crate_22",
        north_faction_crate_1: "crate_23f",
        north_faction_crate_2: "crate_19f",
        south_faction_crate_1: "crate_02f",
        south_faction_crate_2: "crate_22",
        east_faction_crate_1: "crate_22",
        east_faction_crate_2: "crate_23f",
        west_faction_crate_1: "crate_02f",
        west_faction_crate_2: "crate_19f",
    }),
    lake_complex_01: createLakeComplex_01({}, {
        groundTintLt: 0x576A33,
        candle: "",
        pillboxComplex: randomObstacleType({ pillbox_complex_01: 1, pillbox_complex_02: 1, }),
        fortressBunker: "bunker_structure_11",
        warehouse1: randomObstacleType({ warehouse_04: 1, warehouse_05: 1, }),
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19f",
        northEastObject: "crate_23f",
        southWestObject: "crate_02f",
        southEastObject: "crate_22",
    }),
    lake_complex_02: createLakeComplex_02({}, {
        groundTintLt: 0x576A33,
        candle: "",
        pillboxComplex: randomObstacleType({ pillbox_complex_01: 1, pillbox_complex_02: 1, }),
        fortressBunker: "bunker_structure_11",
        warehouse1: randomObstacleType({ warehouse_04: 1, warehouse_05: 1, }),
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19f",
        northEastObject: "crate_23f",
        southWestObject: "crate_02f",
        southEastObject: "crate_22",
    }),
    barracks_01: createBarracks_01( {}, {
        skin: "loot_tier_faction_outfits"
    }),
    faction_base_red: createFactionBase({ teamId: 1 },{
        groundTintGp: 0x404F21,
        factionCrate: "crate_02f",
        lootTier: "loot_tier_1",
        tree: "tree_08f",
    }),
    faction_base_blue: createFactionBase({ teamId: 2 },{
        groundTintGp: 0x404F21,
        factionCrate: "crate_22",
        lootTier: "loot_tier_1",
        tree: "tree_08f",
    }),
    faction_base_green: createFactionBase({ teamId: 3 },{
        groundTintGp: 0x404F21,
        factionCrate: "crate_19f",
        lootTier: "loot_tier_1",
        tree: "tree_08f",
    }),
    faction_base_orange: createFactionBase({ teamId: 4 },{
        groundTintGp: 0x404F21,
        factionCrate: "crate_23f",
        lootTier: "loot_tier_1",
        tree: "tree_08f",
    }),
    logging_complex_01f: createLoggingComplex({ teamId: 3 }, {
        groundTintLt: 0x576A33,
        groundTintDk: 0x404F21,
        chest: "chest_02",
    }),
    logging_complex_02f: createLoggingComplex2({ teamId: 3 }, { 
        groundTintDk: 0x455722 
    }),
    logging_complex_03f: createLoggingComplex3({ teamId: 3 }, { 
        groundTintDk: 0x404F21 
    }),
    pillbox_01: createPillbox_01({},{
        skin: "loot_tier_faction_outfits"
    }),
    pillbox_bunker_01: createPillbox_01Bunker({},{
        melee: randomObstacleType({ loot_tier_woodaxe: 1, loot_tier_barn_melee: 1, }),
        vault: randomObstacleType({ 
            pillbox_bunker_vault_01: 3,
            pillbox_bunker_vault_02: 3,
            pillbox_bunker_vault_03: 2,
            pillbox_bunker_vault_04: 1.5,
            pillbox_bunker_vault_05: 2,
        }),
    }),
    pillbox_bunker_vault_01: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_airdrop_armor",
        hiddenRoom2: "loot_tier_flare_gun_pillbox",
    }),
    pillbox_bunker_vault_02: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_tachis",
        hiddenRoom2: "loot_tier_flare_gun_pillbox",
    }),
    pillbox_bunker_vault_03: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_tachis",
        hiddenRoom2: "case_03",
    }),
    pillbox_bunker_vault_04: createPillbox_01BunkerVault({}, {
        hiddenRoomCenter: "stone_04",
    }),
    pillbox_bunker_vault_05: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_flare_gun_pillbox",
        hiddenRoom2: "chest_02",
    }),
    pillbox_complex_01: createPillboxComplex_01 ({}, {
        groundTintLt: 0x576A33,
        groundTintDk: 0x404F21,
        pillbox: "pillbox_structure_01",
        cache: "cache_01f",
    }),
    pillbox_02: createPillbox_02({},{
        skin: "loot_tier_faction_outfits"
    }),
    pillbox_complex_02: createPillboxComplex_02 ({}, {
        groundTintLt: 0x576A33,
        groundTintDk: 0x404F21,
        pillbox: "pillbox_structure_02",
        cache: "cache_01f",
    }),
    no_mans_land_north: createNoMansLandVertical({ }, { }),
    no_mans_land_south: createNoMansLandVertical({ }, { }),
    no_mans_land_east: createNoMansLandHorizontal({ }, { }),
    no_mans_land_west: createNoMansLandHorizontal({ }, { }),
    statue_structure_red: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    statue_structure_blue: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_02",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    statue_structure_green: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_03",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    statue_structure_orange: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_04",
                pos: v2.create(0.5, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    teahouse_complex_01f: createTeaHouseComplex({ teamId: 4 }, {
        grass_color: 0x404F21,
        tree_small: "tree_08f",
        tree_large: "tree_08f",
    }),
    bunker_fortress_vault_01: createFortressBunkerVault({}, {
        statue: "statue_top_05",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
    }),
    bunker_fortress_vault_02: createFortressBunkerVault({}, {
        statue: "statue_top_06",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
    }),
    bunker_fortress_vault_03: createFortressBunkerVault({}, {
        statue: "statue_top_07",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
    }),
    bunker_fortress_vault_04: createFortressBunkerVault({}, {
        statue: "statue_top_08",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
    }),

    //Multi faction spring

    lake_complex_01sp: createLakeComplex_01({}, {
        groundTintPath: 0x334a0e,
        groundTintGp: 0x253210,
        groundTintLt: 0x334a0e,
        pillboxComplex: randomObstacleType({ pillbox_complex_01sp: 1, pillbox_complex_02sp: 1, }),
        fortressBunker: "bunker_structure_11",
        warehouse1: randomObstacleType({ warehouse_04: 1, warehouse_05: 1, }),
        tree: "tree_08sp",
        candle: "",
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19f",
        northEastObject: "crate_23f",
        southWestObject: "crate_02f",
        southEastObject: "crate_22",
    }),
    pillbox_complex_01sp: createPillboxComplex_01 ({}, {
        groundTintLt: 0x334a0e,
        groundTintDk: 0x253210,
        tree: "tree_08sp",
        cache: "cache_01f",
    }),
    pillbox_complex_02sp: createPillboxComplex_02 ({}, {
        groundTintLt: 0x334a0e,
        groundTintDk: 0x253210,
        tree: "tree_08sp",
        cache: "cache_01f",
    }),
    logging_complex_01fsp: createLoggingComplex({ teamId: 3 }, {
        groundTintLt: 0x334a0e,
        groundTintDk: 0x253210,
        chest: "chest_02",
    }),
    faction_base_red_sp: createFactionBase({ teamId: 1 },{
        groundTintGp: 0x334a0e,
        factionCrate: "crate_02f",
        lootTier: "loot_tier_1",
        tree: "tree_08sp",
    }),
    faction_base_blue_sp: createFactionBase({ teamId: 2 },{
        groundTintGp: 0x334a0e,
        factionCrate: "crate_22",
        lootTier: "loot_tier_1",
        tree: "tree_08sp",
    }),
    faction_base_green_sp: createFactionBase({ teamId: 3 },{
        groundTintGp: 0x334a0e,
        factionCrate: "crate_19f",
        lootTier: "loot_tier_1",
        tree: "tree_08sp",
    }),
    faction_base_orange_sp: createFactionBase({ teamId: 4 },{
        groundTintGp: 0x334a0e,
        factionCrate: "crate_23f",
        lootTier: "loot_tier_1",
        tree: "tree_08sp",
    }),

    //Multi faction winter

    lake_complex_01x: createLakeComplex_01({}, {
        groundTintPath: 0x484848,
        groundTintGp: 0x484848,
        groundTintLt: 0x4D4D4D,
        pillboxComplex: randomObstacleType({ pillbox_complex_01x: 1, pillbox_complex_02x: 1, }),
        bank: "bank_01x",
        fortressBunker: "bunker_structure_11x",
        warehouse1: randomObstacleType({ warehouse_04x: 1, warehouse_05x: 1, }),
        warehouse2: "warehouse_02x",
        barracks: "barracks_01x",
        tree: "tree_10",
        candle: "candle_lit_01",
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19fx",
        northEastObject: "crate_23fx",
        southWestObject: "crate_02fx",
        southEastObject: "crate_22x",
    }),
    barracks_01x: createBarracks_01( {}, {
        skin: "loot_tier_faction_outfits",
        decoration_01: "candle_lit_01",
    }),
    pillbox_01x: createPillbox_01({},{
        skin: "loot_tier_faction_outfits",
        decoration_01: "candle_lit_01",
    }),
    pillbox_bunker_01x: createPillbox_01Bunker({},{
        decoration_01: "candle_lit_01",
        melee: randomObstacleType({ loot_tier_woodaxe: 1, loot_tier_iceaxe: 1, }),
        vault: randomObstacleType({ 
            pillbox_bunker_vault_01: 3,
            pillbox_bunker_vault_02: 3,
            pillbox_bunker_vault_03: 2,
            pillbox_bunker_vault_04x: 1.5,
            pillbox_bunker_vault_05: 2,
        }),
    }),
    pillbox_bunker_vault_04x: createPillbox_01BunkerVault({}, {
        hiddenRoomCenter: "stone_04x",
    }),
    pillbox_complex_01x: createPillboxComplex_01 ({}, {
        groundTintLt: 0x484848,
        groundTintDk: 0x4D4D4D,
        pillbox: "pillbox_structure_01x",
        tree: "tree_10",
        decoration_01: "candle_lit_01",
        cache: "cache_01fx",
    }),
    pillbox_02x: createPillbox_02({},{
        skin: "loot_tier_faction_outfits",
        decoration_01: "candle_lit_01",
    }),
    pillbox_complex_02x: createPillboxComplex_02 ({}, {
        groundTintLt: 0x484848,
        groundTintDk: 0x4D4D4D,
        pillbox: "pillbox_structure_02x",
        tree: "tree_10",
        decoration_01: "candle_lit_01",
        cache: "cache_01fx",
    }),
    camp_01f_red: createCamp({ teamId: 1}, {
        groundTintDk: 0x4D4D4D,
        crate: "crate_02fx",
        light: "decal_light_01",
    }),
    camp_01f_blue: createCamp({ teamId: 2}, {
        groundTintDk: 0x4D4D4D,
        crate: "crate_22x",
        light: "decal_light_01",
    }),
    camp_01f_green: createCamp({ teamId: 3}, {
        groundTintDk: 0x4D4D4D,
        crate: "crate_19fx",
        light: "decal_light_01",
    }),
    camp_01f_orange: createCamp({ teamId: 4}, {
        groundTintDk: 0x4D4D4D,
        crate: "crate_23fx",
        light: "decal_light_01",
    }),
    logging_complex_01fx: createLoggingComplex({ teamId: 3 }, {
        groundTintLt: 0x484848,
        groundTintDk: 0x4D4D4D,
        chest: "chest_02",
    }),
    faction_base_red_x: createFactionBase({ teamId: 1 },{
        groundTintGp: 0x484848,
        factionCrate: "crate_02fx",
        lootTier: "loot_tier_1",
        tree: "tree_10",
        decoration_01: "candle_lit_01",
    }),
    faction_base_blue_x: createFactionBase({ teamId: 2 },{
        groundTintGp: 0x484848,
        factionCrate: "crate_22x",
        lootTier: "loot_tier_1",
        tree: "tree_10",
        decoration_01: "candle_lit_01",
    }),
    faction_base_green_x: createFactionBase({ teamId: 3 },{
        groundTintGp: 0x484848,
        factionCrate: "crate_19fx",
        lootTier: "loot_tier_1",
        tree: "tree_10",
        decoration_01: "candle_lit_01",
    }),
    faction_base_orange_x: createFactionBase({ teamId: 4 },{
        groundTintGp: 0x484848,
        factionCrate: "crate_23fx",
        lootTier: "loot_tier_1",
        tree: "tree_10",
        decoration_01: "candle_lit_01",
    }),
    teahouse_complex_01fx: createTeaHouseComplex({ teamId: 4,}, {
        grass_color: 0x484848,
        tea_house: "teahouse_01x",
        tree_small: "tree_10",
        tree_large: "tree_10",
    }),
    bunker_fortress_vault_01x: createFortressBunkerVault({}, {
        statue: "statue_top_05",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        melee: "loot_tier_iceaxe",
    }),
    bunker_fortress_vault_02x: createFortressBunkerVault({}, {
        statue: "statue_top_06",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        melee: "loot_tier_iceaxe",
    }),
    bunker_fortress_vault_03x: createFortressBunkerVault({}, {
        statue: "statue_top_07",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        melee: "loot_tier_iceaxe",
    }),
    bunker_fortress_vault_04x: createFortressBunkerVault({}, {
        statue: "statue_top_08",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        melee: "loot_tier_iceaxe",
    }),

    // Multi faction potato

    lake_complex_01po: createLakeComplex_01({}, {
        groundTintLt: 0x576A33,
        pillboxComplex: randomObstacleType({ pillbox_complex_01po: 1, pillbox_complex_02po: 1, }),
        warehouse1: randomObstacleType({ warehouse_04: 1, warehouse_05: 1, }),
        loot_tier_center_armor: "loot_tier_helmet_03_potato",
        candle: "",
        fortressBunker: "bunker_structure_11po",
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19f",
        northEastObject: "crate_23f",
        southWestObject: "crate_02f",
        southEastObject: "crate_22",
    }),
    pillbox_bunker_01po: createPillbox_01Bunker({},{
        melee: randomObstacleType({ loot_tier_woodaxe: 1, loot_tier_barn_melee: 1, }),
        vault: randomObstacleType({ 
            pillbox_bunker_vault_01po: 3,
            pillbox_bunker_vault_02po: 3,
            pillbox_bunker_vault_03: 2,
            pillbox_bunker_vault_04: 1.5,
            pillbox_bunker_vault_05po: 2,
        }),
    }),
    pillbox_bunker_vault_01po: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_helmet_03_potato",
        hiddenRoom2: "loot_tier_flare_gun_pillbox",
    }),
    pillbox_bunker_vault_02po: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_helmet_03_potato",
        hiddenRoom2: "loot_tier_tachis",
    }),
    pillbox_bunker_vault_05po: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_helmet_03_potato",
        hiddenRoom2: "chest_02",
    }),
    pillbox_complex_01po: createPillboxComplex_01 ({}, {
        groundTintLt: 0x576A33,
        groundTintDk: 0x404F21,
        pillbox: "pillbox_structure_01po",
        cache: "cache_01f",
    }),
    pillbox_complex_02po: createPillboxComplex_02 ({}, {
        groundTintLt: 0x576A33,
        groundTintDk: 0x404F21,
        pillbox: "pillbox_structure_02po",
        cache: "cache_01f",
    }),
    bunker_fortress_vault_01po: createFortressBunkerVault({}, {
        statue: "statue_top_05",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        case: "case_11po",
    }),
    bunker_fortress_vault_02po: createFortressBunkerVault({}, {
        statue: "statue_top_06",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        case: "case_11po",
    }),
    bunker_fortress_vault_03po: createFortressBunkerVault({}, {
        statue: "statue_top_07",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        case: "case_11po",
    }),
    bunker_fortress_vault_04po: createFortressBunkerVault({}, {
        statue: "statue_top_08",
        randomObj: randomObstacleType({ pot_06: 1, "": 1, }),
        case: "case_11po",
    }),

    //multifactions turkey

    lake_complex_01tr: createLakeComplex_01({}, {
        groundTintLt: 0xB39B33,
        groundTintGp: 0xB39B33,
        groundTintPath: 0x96822B,
        tree: "tree_07",
        candle: "",
        pillboxComplex: randomObstacleType({ pillbox_complex_01tr: 1, pillbox_complex_02tr: 1, }),
        fortressBunker: "bunker_structure_11",
        warehouse1: randomObstacleType({ warehouse_04: 1, warehouse_05: 1, }),
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19f",
        northEastObject: "crate_23f",
        southWestObject: "crate_02f",
        southEastObject: "crate_22",
    }),
    logging_complex_01ftr: createLoggingComplex({ teamId: 3 }, {
        groundTintLt: 0x96822B,
        groundTintDk: 0x887626,
        chest: "chest_02",
    }),
    pillbox_complex_01tr: createPillboxComplex_01 ({}, {
        groundTintLt: 0x96822B,
        groundTintDk: 0x887626,
        pillbox: "pillbox_structure_01",
        cache: "cache_01f",
        tree: "tree_07",
    }),
    pillbox_complex_02tr: createPillboxComplex_02 ({}, {
        groundTintLt: 0x96822B,
        groundTintDk: 0x887626,
        pillbox: "pillbox_structure_02",
        cache: "cache_01f",
        tree: "tree_07",
    }),
    teahouse_complex_01ftr: createTeaHouseComplex({ teamId: 4 }, {
        grass_color: 0x96822B,
        tree_small: "tree_07",
        tree_large: "tree_07",
    }),
    faction_base_red_tr: createFactionBase({ teamId: 1 },{
        groundTintGp: 0xB39B33,
        factionCrate: "crate_02",
        lootTier: "loot_tier_1",
        tree: "tree_07",
    }),
    faction_base_blue_tr: createFactionBase({ teamId: 2 },{
        groundTintGp: 0xB39B33,
        factionCrate: "crate_22",
        lootTier: "loot_tier_1",
        tree: "tree_07",
    }),
    faction_base_green_tr: createFactionBase({ teamId: 3 },{
        groundTintGp: 0xB39B33,
        factionCrate: "crate_19",
        lootTier: "loot_tier_1",
        tree: "tree_07",
    }),
    faction_base_orange_tr: createFactionBase({ teamId: 4 },{
        groundTintGp: 0xB39B33,
        factionCrate: "crate_23",
        lootTier: "loot_tier_1",
        tree: "tree_07",
    }),

    // Multi faction potato

    lake_complex_01sv: createLakeComplex_01({}, {
        groundTintLt: 0xA6A32C,
        groundTintGp: 0x959329,
        groundTintPath: 0x959329,
        pillboxComplex: randomObstacleType({ pillbox_complex_01sv: 1, pillbox_complex_02sv: 1, }),
        candle: "",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
        fortressBunker: "bunker_structure_11",
        loot_tier_center: "loot_tier_surviv",
        loot_tier_center2: "loot_tier_guns",
        loot_tier_docks: "loot_tier_guns",
        southStatue: "statue_structure_red",
        eastStatue: "statue_structure_blue",
        westStatue: "statue_structure_green",
        northStatue: "statue_structure_orange",
        northWestObject: "crate_19f",
        northEastObject: "crate_23f",
        southWestObject: "crate_02f",
        southEastObject: "crate_22",
    }),
    logging_complex_01fsv: createLoggingComplex({ teamId: 3 }, {
        groundTintLt: 0xA6A32C,
        groundTintDk: 0x959329,
    }),
    teahouse_complex_01fsv: createTeaHouseComplex({ teamId: 4 }, {
        grass_color: 0xA6A32C,
        tree_small: randomObstacleType({ tree_01sv: 1, "": 3, }),
        tree_large: randomObstacleType({ tree_12: 1, "": 3, }),
    }),
    faction_base_red_sv: createFactionBase({ teamId: 1 },{
        groundTintGp: 0x959329,
        factionCrate: "crate_02f",
        lootTier: "loot_tier_1",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
    }),
    faction_base_blue_sv: createFactionBase({ teamId: 2 },{
        groundTintGp: 0x959329,
        factionCrate: "crate_22",
        lootTier: "loot_tier_1",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
    }),
    faction_base_green_sv: createFactionBase({ teamId: 3 },{
        groundTintGp: 0x959329,
        factionCrate: "crate_19f",
        lootTier: "loot_tier_1",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
    }),
    faction_base_orange_sv: createFactionBase({ teamId: 4 },{
        groundTintGp: 0x959329,
        factionCrate: "crate_23f",
        lootTier: "loot_tier_1",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
    }),

    // Halloween

    barn_01h: createBarn({}, {
        porch_01: "cache_pumpkin_02",
        bonus_door: "house_door_02",
    }),
    warehouse_01h: createWarehouse({}, {
        topLeftObs: "crate_01",
        topRightObs: "crate_01",
        botRightObs: "crate_01",
        decoration_01: "candle_lit_01",
        ignoreMapSpawnReplacement: true,
    }),
    junkyard_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        ori: 0,
        mapObstacleBounds: [collider.createCircle(v2.create(0, 0), 37)],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(-8.5, 24), v2.create(13, 9)),
                color: 0x121401,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(26.75, 8.5),
                    v2.create(8, 5.5),
                ),
                color: 0x121401,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(23.75, -15.5),
                    v2.create(7, 5.5),
                ),
                color: 0x121401,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-23.5, -3),
                    v2.create(4.75, 3.5),
                ),
                color: 0x121401,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-3.5, -19.5),
                    v2.create(4, 6.5),
                ),
                color: 0x121401,
            },
        ],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "tree_05b",
                pos: v2.create(0, 0),
                scale: 1.5,
                ori: 0,
            },
            {
                type: "candle_lit_01",
                pos: v2.create(-9, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "candle_lit_01",
                pos: v2.create(9, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "candle_lit_01",
                pos: v2.create(-6.5, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "candle_lit_01",
                pos: v2.create(6.5, -7),
                scale: 1,
                ori: 0,
            },
            {
                type: "candle_lit_01",
                pos: v2.create(0, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-2.5, 29.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-6.5, 29),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-10.5, 29.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-14.5, 30),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(1.5, 23.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-2.5, 24.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-6.5, 24),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-10.5, 24),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-14.5, 23.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-18.5, 24.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-2.5, 18.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-6.5, 18),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-10.5, 18.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ refrigerator_01: 3, "": 1 }),
                pos: v2.create(-14.5, 19),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, table_01: 3 }),
                pos: v2.create(22.5, 6),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, table_01: 3 }),
                pos: v2.create(29, 6),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, table_01: 3 }),
                pos: v2.create(24.5, 11),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, table_01: 3 }),
                pos: v2.create(31, 11),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ oven_01: 3, "": 1 }),
                pos: v2.create(20, -13),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ oven_01: 3, "": 1 }),
                pos: v2.create(24, -12.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ oven_01: 3, "": 1 }),
                pos: v2.create(28, -13.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ oven_01: 3, "": 1 }),
                pos: v2.create(22, -18.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ oven_01: 3, "": 1 }),
                pos: v2.create(26, -18.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, toilet_01: 3 }),
                pos: v2.create(-1.5, -16),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, toilet_01: 3 }),
                pos: v2.create(-5, -22),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, toilet_01: 3 }),
                pos: v2.create(-5.5, -17.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, toilet_01: 3 }),
                pos: v2.create(-1.5, -23.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, vending_01: 3 }),
                pos: v2.create(-25.5, -4.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, vending_01: 3 }),
                pos: v2.create(-21.5, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, cache_03: 3 }),
                pos: v2.create(-24, 7),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, cache_03: 3 }),
                pos: v2.create(14, 18),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, cache_03: 3 }),
                pos: v2.create(-18, -16),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, cache_03: 3 }),
                pos: v2.create(9.5, -16),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ "": 1, cache_03: 3 }),
                pos: v2.create(25.5, -2.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
        ],
    },
    house_red_01h: createHouseRed({}, {
        porch_01: "cache_pumpkin_02",
        stand: "stand_01",
    }),
    house_red_02h: createHouseRed2({}, {
        porch_01: "cache_pumpkin_02",
        stand: "stand_01",
    }),
    cabin_02: createCabin({}, {
        cabin_mount: "gun_mount_02",
        porch_01: "cache_pumpkin_02",
    }),
    mansion_02: createMansion({}, {
        decoration_01: "decal_web_01",
        decoration_02: "candle_lit_01",
        porch_01: "cache_pumpkin_02",
        entry_loot: "",
    }),
    mansion_cellar_02: createMansionCellar({}, {
        decoration_01: "decal_web_01",
        decoration_02: "candle_lit_01",
        mid_obs_01: "pumpkin_01",
    }),
    greenhouse_02: createGreenhouse({
        mapObjects: [
            {
                type: "glass_wall_10",
                pos: v2.create(-7, 19.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(-7, -19.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(-12.5, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(-12.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(-12.5, -15),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(-12.5, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(7, 19.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(7, -19.5),
                scale: 1,
                ori: 1,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(12.5, 15),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(12.5, 5),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(12.5, -15),
                scale: 1,
                ori: 0,
            },
            {
                type: "glass_wall_10",
                pos: v2.create(12.5, -5),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_door_05",
                pos: v2.create(2, 19.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "house_door_05",
                pos: v2.create(-2, -19.75),
                scale: 1,
                ori: 3,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(-4.5, 14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(-7, 2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(-7, -2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(-4.5, -14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(4.5, 14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(7, 2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(7, -2.5),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({ planter_06: 2, "": 1 }),
                pos: v2.create(4.5, -14.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_01",
                pos: v2.create(-15, 11),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-15, 7),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(15.5, -7),
                scale: 1,
                ori: 1,
            },
            {
                type: "barrel_01",
                pos: v2.create(19.5, -7),
                scale: 0.9,
                ori: 0,
            },
            {
                type: "bunker_structure_08b",
                pos: v2.create(-9.5, -15.5),
                scale: 1,
                ori: 0,
            },
        ],
    }, {
        floor_images: [
            {
                sprite: "map-building-greenhouse-floor-02.img",
                pos: v2.create(0, 10),
                scale: 0.5,
                alpha: 1,
                tint: 0xffffff,
                rot: 2,
            },
            {
                sprite: "map-building-greenhouse-floor-02.img",
                pos: v2.create(0, -10),
                scale: 0.5,
                alpha: 1,
                tint: 0xffffff,
            },
            {
                sprite: "map-building-porch-01.img",
                pos: v2.create(0, 21),
                scale: 0.5,
                alpha: 1,
                tint: 0xffffff,
                rot: 0,
            },
            {
                sprite: "map-building-porch-01.img",
                pos: v2.create(0, -21),
                scale: 0.5,
                alpha: 1,
                tint: 0xffffff,
                rot: 2,
            },
        ],
        ceiling_images: [
            {
                sprite: "map-building-greenhouse-ceiling-02.img",
                scale: 1,
                alpha: 1,
                tint: 0xffffff,
            },
        ],
    }),
    // Potato

    shilo_01: createShilo({}),

    // Savannah

    warehouse_03sv: createWarehouse3({}, {
        specialLoot: "case_08sv",
    }),
    kopje_brush_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(18, 18)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({
                    loot_tier_1: 1,
                    loot_tier_2: 1,
                    loot_tier_surviv: 1,
                }),
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(0, 0),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(1, 6),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-4, 3),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-5, -2),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(2.5, -5),
                scale: 1.5,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-1, -8),
                scale: 1.5,
                ori: 0,
            },
        ],
    },
    grassy_cover_01: createGrassyCover({
        mapObjects: [
            {
                type: "loot_tier_1",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "grassy_wall_8",
                pos: v2.create(0, 4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "grassy_wall_8",
                pos: v2.create(0, -4.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "grassy_wall_3",
                pos: v2.create(0, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "grassy_wall_3",
                pos: v2.create(0, -3),
                scale: 1,
                ori: 2,
            },
        ],
    }),
    grassy_cover_02: createGrassyCover({
        mapObjects: [
            {
                type: "loot_tier_1",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "grassy_wall_8",
                pos: v2.create(0, 4.75),
                scale: 1,
                ori: 1,
            },
            {
                type: "grassy_wall_8",
                pos: v2.create(0, -4.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "grassy_wall_3",
                pos: v2.create(-3.5, 3),
                scale: 1,
                ori: 0,
            },
            {
                type: "grassy_wall_3",
                pos: v2.create(3.5, -3),
                scale: 1,
                ori: 2,
            },
        ],
    }),
    grassy_cover_03: createGrassyCover({
        mapObjects: [
            {
                type: "loot_tier_1",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "grassy_wall_8",
                pos: v2.create(-5, 1.5),
                scale: 1,
                ori: 0,
            },
            {
                type: "grassy_wall_8",
                pos: v2.create(1, -4.75),
                scale: 1,
                ori: 3,
            },
            {
                type: "grassy_wall_3",
                pos: v2.create(-3.25, 5),
                scale: 1,
                ori: 1,
            },
            {
                type: "grassy_wall_3",
                pos: v2.create(4.5, -3),
                scale: 1,
                ori: 2,
            },
        ],
    }),
    grassy_cover_complex_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(30, 10)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({
                    grassy_cover_01: 1,
                    grassy_cover_02: 1,
                    grassy_cover_03: 1,
                }),
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    grassy_cover_01: 1,
                    grassy_cover_02: 1,
                    grassy_cover_03: 1,
                }),
                pos: v2.create(-15, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    grassy_cover_01: 1,
                    grassy_cover_02: 1,
                    grassy_cover_03: 1,
                }),
                pos: v2.create(15, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },
    brush_clump_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(17, 17)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({
                    loot_tier_1: 1,
                    loot_tier_2: 1,
                    loot_tier_surviv: 1,
                }),
                pos: v2.create(-2, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    stone_01: 3,
                    barrel_01: 3,
                    "": 1,
                }),
                pos: v2.create(2, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-13, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-6, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(0, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(7, 2),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(12, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(0, -10),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(3, -5),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-3, 5),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-6, 10),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-4, -6),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(5, -13),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(5, 5),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(10, 9),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(10, -9),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-10, -9),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-8, 13),
                scale: 1.75,
                ori: 0,
            },
        ],
    },
    brush_clump_02: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(17, 17)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({
                    loot_tier_1: 1,
                    loot_tier_2: 1,
                    loot_tier_surviv: 1,
                }),
                pos: v2.create(2, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    stone_01: 3,
                    barrel_01: 3,
                    "": 1,
                }),
                pos: v2.create(-2, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-12, 4),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-6, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(0, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(7, -12),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(12, 2),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(1, -11),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(3, -4),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-3, 4),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(3, 11),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(11, 12),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(5, 5),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(9, 8),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(10, -9),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-8, 13),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-7, 9),
                scale: 1.75,
                ori: 0,
            },
        ],
    },
    brush_clump_03: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true, beach: false },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(17, 17)),
        ],
        mapGroundPatches: [],
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: randomObstacleType({
                    loot_tier_1: 1,
                    loot_tier_2: 1,
                    loot_tier_surviv: 1,
                }),
                pos: v2.create(2, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    stone_01: 3,
                    barrel_01: 3,
                    "": 1,
                }),
                pos: v2.create(-2, -2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-12, 4),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-6, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(0, 0),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(7, -11.5),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(1, -13.5),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(3, -4),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-3, 4),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(10, -9),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-3, 13),
                scale: 1.75,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    brush_01sv: 5,
                    brush_02sv: 5,
                    "": 1,
                }),
                pos: v2.create(-7, 9),
                scale: 1.75,
                ori: 0,
            },
        ],
    },
    savannah_patch_01: createSavannahPatch({
        terrain: { grass: true, beach: false, spawnPriority: 1 },
    }, {
        grass_color: 0xebc634,
    }),
    kopje_patch_01: createKopjePatch({
        terrain: { grass: true, beach: false, spawnPriority: 2 },
    }, {
        grass_color: 0x7a9e19,
    }),
    perch_01: createPerch({}),

    oasis_01sv: createOasis({}, {
        groundTint: 0x7a9e19,
        centralCrate: "crate_21",
        outerCrate: "crate_02sv_lake",
    }),
    pillbox_01sv: createPillbox_01({},{
        perk: "loot_tier_perks",
        bunkerCrate: randomObstacleType({ crate_08: 2, crate_02sv: 1, }),
    }),
    pillbox_bunker_01sv: createPillbox_01Bunker({},{
        bunkerCrate: "crate_21",
        milCrate: randomObstacleType({ mil_crate_04: 1, mil_crate_05: 1, }),
        lootTier1: "loot_tier_guns",
        lootTier2: "loot_tier_guns",
        melee: "loot_tier_stonehammer",
        vault: randomObstacleType({ 
            pillbox_bunker_vault_01sv: 3,
            pillbox_bunker_vault_02: 3,
            pillbox_bunker_vault_03: 3,
            pillbox_bunker_vault_05: 3,
            pillbox_bunker_vault_06: 1,
            pillbox_bunker_vault_07: 0.5,
        }),
    }),
    pillbox_bunker_vault_01sv: createPillbox_01BunkerVault({}, {
        hiddenRoom1: "loot_tier_perks",
        hiddenRoom2: "loot_tier_flare_gun_pillbox",
    }),
    pillbox_bunker_vault_06: createPillbox_01BunkerVault({}, {
        hiddenRoom2: "case_10",
    }),
    pillbox_bunker_vault_07: createPillbox_01BunkerVault({}, {
        hiddenRoomCenter: "crate_21sv_m",
    }),
    pillbox_complex_01sv: createPillboxComplex_01 ({}, {
        groundTintLt: 0xA6A32C,
        groundTintDk: 0x959329,
        pillbox: "pillbox_structure_01sv",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
        specialCrate: "crate_21",
        cache: "cache_01sv",
        propaneTank: "propane_01",
        outhouse: "outhouse_01",
    }),
    pillbox_02sv: createPillbox_02({},{
        perk: "loot_tier_perks",
        shotgunCrate: "mil_crate_05",
        bunkerCrate: randomObstacleType({ crate_08: 2, crate_02sv: 1, }),
    }),
    pillbox_complex_02sv: createPillboxComplex_02 ({}, {
        groundTintLt: 0xA6A32C,
        groundTintDk: 0x959329,
        pillbox: "pillbox_structure_02sv",
        tree: randomObstacleType({ tree_01sv: 1, tree_12: 1, "": 3, }),
        specialCrate: "crate_21",
        cache: "cache_01sv",
        propaneTank: "propane_01",
        outhouse: "outhouse_01",
    }),
    mansion_01sv: createMansion({}, {
        saferoom: randomObstacleType({ saferoom_01: 1, saferoom_01sv: 1, }),
    }),

    // Winter

    hut_01x: createHut({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-hut-ceiling-01.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(4.5, 0.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-0.5, 5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
            ],
        },
    }, {}),

    hut_02x: createHut({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-hut-ceiling-02.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(4.5, 0.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(0.5, -4.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
        map: { displayType: "hut_01x" },
    }, {
        specialLoot: "pot_02",
    }),

    warehouse_01x: createWarehouse({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-warehouse-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(7.5, 5),
                    scale: 0.9,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-8.5, 4),
                    scale: 0.9,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(22.25, 11.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-22.25, -11.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
    }, {
        topLeftObs: "crate_01",
        topRightObs: "crate_01",
        botRightObs: "crate_01",
        ignoreMapSpawnReplacement: true,
    }),

    warehouse_02x: createWarehouse2({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-warehouse-ceiling-02.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(0, 4),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(20.25, -9.75),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-20.25, 9.75),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
    }),

    warehouse_03x: createWarehouse3({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-warehouse-ceiling-01.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(7.5, 5),
                    scale: 0.9,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-8.5, 4),
                    scale: 0.9,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(22.25, 11.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-22.25, -11.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
    }, {
        crate: randomObstacleType({ crate_03: 3, crate_03x: 1 }),
    }),

    shack_01x: createShack2({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-shack-ceiling-01.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-4, 2.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(3.5, -0.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
            ],
        },
    }),

    shack_02x: createShack({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-shack-ceiling-02.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-2, 1),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
            ],
        },
    }),
    shack_03x: createShack3({
        terrain: {
            bridge: { nearbyWidthMult: 1 },
            nearbyRiver: {
                radMin: 0.75,
                radMax: 1.5,
                facingOri: 1,
            },
        },
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-shack-ceiling-03.img",
                    pos: v2.create(0.5, 0.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0x9f9f9f,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(3.75, 1.75),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
            ],
        },
    }),
    outhouse_01x: createOutHouse({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-outhouse-ceiling.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(2.25, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
            ],
        },
    }, {}),
    outhouse_02: createOutHouse({
        map: { display: true, color: 0x9e4116, scale: 1 },
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(0, 1.45),
                        v2.create(3.6, 3.2),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(0, 1.4),
                        v2.create(3.8, 3.4),
                    ),
                },
            ],
            imgs: [
                {
                    sprite: "map-building-outhouse-ceiling.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xd19698,
                },
            ],
            destroy: {
                wallCount: 2,
                particleCount: 15,
                particle: "outhouseBreak",
                residue: "map-outhouse-res.img",
            },
        },
    }, {
        obs: "toilet_02b",
    }),
    barn_01x: createBarn({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-barn-ceiling-01.img",
                    pos: v2.create(0, -2),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-barn-ceiling-02.img",
                    pos: v2.create(0, 13.2),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(-14.5, 5.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(-0.5, -9),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-03.img",
                    pos: v2.create(14.5, 5.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
            ],
        },
    }, {
        bonus_door: "house_door_02",
    }),
    barn_02x: createBarn({
        teamId: 4,
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-barn-ceiling-01.img",
                    pos: v2.create(0, -2),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-barn-ceiling-02.img",
                    pos: v2.create(0, 13.2),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(-14.5, 5.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(-0.5, -9),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-03.img",
                    pos: v2.create(14.5, 5.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
            ],
        },
        map: { displayType: "barn_01" },
    }, {
        bonus_room: "barn_basement_structure_01x",
        bonus_door: "",
    }),
    bank_01x: createBank({
        teamId: 1,
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-bank-ceiling-01.img",
                    pos: v2.create(-16, 7),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-bank-ceiling-02.img",
                    pos: v2.create(6, 0),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-bank-ceiling-03.img",
                    pos: v2.create(22, 8),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(-13, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(1.25, 9.25),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(13.75, 15.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(15.25, -15.75),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
            ],
        },
    }, {}),
    police_01x: createPoliceStation({
        teamId: 2,
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-police-ceiling-01.img",
                    pos: v2.create(-21.5, 8.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-police-ceiling-02.img",
                    pos: v2.create(10.5, 0),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-police-ceiling-03.img",
                    pos: v2.create(31.96, 12.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(13, 17.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(-21, 14),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-03.img",
                    pos: v2.create(30.25, 6.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-07.img",
                    pos: v2.create(4.5, -3.25),
                    scale: 0.6,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-40.25, 14.75),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-38.75, 0.75),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
            ],
        },
    }),
    house_red_01x: createHouseRed({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-house-ceiling.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(-5.5, 8.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(4.5, -7),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
    }, {
        plant: "tree_interior_11",
        plant_pos: v2.create(-10, -8.5),
        plant_loot: randomObstacleType({ loot_tier_surviv: 1 }),
    }),
    house_red_02x: createHouseRed2({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-house-ceiling.img",
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xcfcfcf,
                    rot: 2,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(3.5, 6),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(-4.5, -8),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
    }, {
        plant: "tree_interior_11",
        plant_pos: v2.create(4, 8.5),
        plant_loot: randomObstacleType({ loot_tier_surviv: 1 }),
    }),
    cabin_01x: createCabin({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-cabin-ceiling-01a.img",
                    pos: v2.create(0, 0.5),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-cabin-ceiling-01b.img",
                    pos: v2.create(4, -13),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(-13, 6),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(-3.5, -6.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-03.img",
                    pos: v2.create(10.75, 8.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-chimney-01.img",
                    pos: v2.create(13, 2),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    removeOnDamaged: true,
                },
            ],
        },
    }, {}),
    mansion_01x: createMansion({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-mansion-ceiling.img",
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(6, 19.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(-16, 8),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-03.img",
                    pos: v2.create(20.25, -1.75),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-04.img",
                    pos: v2.create(10.25, -13.25),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(10.25, 6.25),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-07.img",
                    pos: v2.create(-21.25, -20.25),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-29.75, 13.25),
                    scale: 0.75,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
    }, {
        tree: "tree_11",
        tree_scale: 0.8,
        tree_loot: "loot_tier_1",
        bush_chance: 999,
    }),
    teahouse_01x: createTeahouse({}, {
        ceilingImgs: [
            {
                sprite: "map-snow-04.img",
                pos: v2.create(4, 0.5),
                scale: 1,
                alpha: 1,
                tint: 0xffffff,
                rot: 0,
            },
            {
                sprite: "map-snow-06.img",
                pos: v2.create(11.75, -5),
                scale: 0.75,
                alpha: 1,
                tint: 0xffffff,
                rot: 1,
            },
            {
                sprite: "map-snow-06.img",
                pos: v2.create(-11.75, 5),
                scale: 0.75,
                alpha: 1,
                tint: 0xffffff,
                rot: 3,
            },
        ],
    }),
    teahouse_complex_01x: createTeaHouseComplex({
        teamId: 4,
    }, {
        grass_color: 0x9e9e9e,
        tea_house: "teahouse_01x",
        tree_small: "tree_10",
        tree_large: "tree_10",
    }),
    bridge_lg_01x: createBridgeLarge({
        ceiling: {
            imgs: [
                {
                    sprite: "map-building-bridge-lg-ceiling.img",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-03.img",
                    pos: v2.create(-10, -4),
                    scale: 0.4,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-07.img",
                    pos: v2.create(8, 4),
                    scale: 0.4,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(15, -5.25),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-15, 5.25),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
    }),
    container_01x: createContainer({
        open: false,
        tint: 0x29414e,
        ceilingImgs: [
            {
                sprite: "map-building-container-ceiling-01.img",
                scale: 0.5,
                alpha: 1,
                tint: 0x29414e,
            },
            {
                sprite: "map-snow-05.img",
                pos: v2.create(0, 3),
                scale: 0.6,
                alpha: 1,
                tint: 0xffffff,
                rot: 0,
            },
        ],
    }),
    // Woods
    workshop_01: createWorkshop({}, {
        left_loot: "loot_tier_1",
        floor_loot: "loot_tier_2",
    }),
    workshop_complex_01: createWorkshopComplex({ teamId: 3 }),
    logging_complex_01: createLoggingComplex({ teamId: 3 }, {}),
    logging_complex_02: createLoggingComplex2({ teamId: 3 }, {}),
    logging_complex_03: createLoggingComplex3({ teamId: 3 }, {}),
    camp_01: createCamp({}, {}),
    teapavilion_01: createTeaPavilion({}, {}),
    teapavilion_complex_01: {
        type: "building",
        map: { display: true, shapes: [] },
        terrain: { grass: true },
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(0, 0), v2.create(14, 14)),
            collider.createAabbExtents(v2.create(0, -20), v2.create(4, 12)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(0, 0), v2.create(12.5, 12.5)),
                color: 0x5c910a,
                roughness: 0.1,
                offsetDist: 0.25,
            },
        ],
        ori: 0,
        floor: {
            surfaces: [{ type: "grass", collision: [] }],
            imgs: [],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "teapavilion_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barrel_02",
                pos: v2.create(11, -4),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_07sp: 2, "": 1 }),
                pos: v2.create(-3, 12),
                scale: 0.9,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_07sp: 2, "": 1 }),
                pos: v2.create(-12, -6),
                scale: 0.9,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_08sp: 2, "": 1 }),
                pos: v2.create(-12.5, 9),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ tree_07sp: 2, "": 1 }),
                pos: v2.create(12, 4),
                scale: 0.9,
                ori: 0,
            },
        ],
    },
    // Woods Spring/Spring

    logging_complex_01sp: createLoggingComplex({}, {
        groundTintLt: 0x334a0e,
        groundTintDk: 0x253210,
    }),
    logging_complex_02sp: createLoggingComplex2({}, {
        groundTintDk: 0x253210,
        tree_08c: "tree_08spc",
    }),
    logging_complex_03sp: createLoggingComplex3({}, { groundTintDk: 0x253210 }),
    teapavilion_01sp: createTeahouseComplexSpring({}, {
        center_loot: "loot_tier_helmet_forest",
        left_loot: "pot_03b",
        right_loot: "pot_03c",
    }),

    // Woods Winter

    workshop_01w: createWorkshop({
        ceiling: {
            zoomRegions: [
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(8, 0),
                        v2.create(16, 20),
                    ),
                    zoomOut: collider.createAabbExtents(
                        v2.create(8, 0),
                        v2.create(11.5, 26.5),
                    ),
                },
                {
                    zoomIn: collider.createAabbExtents(
                        v2.create(-16.5, 4.5),
                        v2.create(8.5, 15.5),
                    ),
                },
            ],
            vision: { dist: 8, width: 5 },
            imgs: [
                {
                    sprite: "map-building-workshop-ceiling-02.img",
                    pos: v2.create(-16.5, 4.5),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-building-workshop-ceiling-01.img",
                    pos: v2.create(8, 0),
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
                {
                    sprite: "map-snow-01.img",
                    pos: v2.create(1, 2),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
                {
                    sprite: "map-snow-02.img",
                    pos: v2.create(17.5, 16),
                    scale: 0.667,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 0,
                },
                {
                    sprite: "map-snow-05.img",
                    pos: v2.create(-12, -7),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 2,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(21.5, -17.15),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 1,
                },
                {
                    sprite: "map-snow-06.img",
                    pos: v2.create(-22.75, 15.9),
                    scale: 0.925,
                    alpha: 1,
                    tint: 0xffffff,
                    rot: 3,
                },
            ],
        },
    }, {
        left_loot: "loot_tier_1",
        floor_loot: "loot_tier_2",
    }),
    workshop_complex_01w: createWorkshopComplex({
        mapObjects: [
            {
                type: "workshop_01w",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "outhouse_01",
                pos: v2.create(-16, -20),
                scale: 1,
                ori: 0,
            },
            {
                type: "container_02",
                pos: v2.create(28.5, 5),
                scale: 1,
                ori: 2,
            },
            {
                type: "barrel_01",
                pos: v2.create(22, -23),
                scale: 1,
                ori: 0,
            },
            {
                type: "tree_02",
                pos: v2.create(-23, -15.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "woodpile_03",
                pos: v2.create(-23, -22),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_03",
                pos: v2.create(26.75, -10.25),
                scale: 1,
                ori: 1,
            },
            {
                type: "woodpile_03",
                pos: v2.create(30.5, -7.75),
                scale: 1,
                ori: 1,
            },
        ],
    }),
    logging_complex_02x: createLoggingComplex2({}, { groundTintDk: 0x9e9e9e }),
    logging_complex_03x: createLoggingComplex3({}, { groundTintDk: 0x9e9e9e }),
    camp_01w: createCamp({}, {
        tree: randomObstacleType({ tree_07: 1, tree_08: 1 }),
    }),
    teapavilion_01w: createTeaPavilion({}, {
        center_loot: "loot_tier_helmet_forest",
        left_loot: "pot_03b",
        right_loot: "pot_03c",
    }),

    // Woods Summer/Summer

    logging_complex_01su: createLoggingComplex({}, {
        groundTintLt: 0x77ad32,
        groundTintDk: 0x4e7d13,
    }),
    logging_complex_02su: createLoggingComplex2({}, { groundTintDk: 0x4e7d13 }),
    logging_complex_03su: createLoggingComplex3({}, { groundTintDk: 0x4e7d13 }),
    teahouse_complex_01su: createTeaHouseComplex({ teamId: 4 }, {
        grass_color: 0x629522,
        tree_small: "tree_08su",
        tree_large: "tree_08su",
    }),

    // Cobalt Factions

    river_town_01cb: {
        type: "building",
        map: {
            display: true,
            shapes: [
                {
                    collider: collider.createAabbExtents(
                        v2.create(70.75, 0.5),
                        v2.create(30, 54.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(77.5, 64),
                        v2.create(23, 10),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(111, -29.5),
                        v2.create(10.5, 24.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(50, 0),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
            ],
        },
        terrain: {
            bridge: { nearbyWidthMult: 1 },
            spawnPriority: 100,
        },
        bridgeLandBounds: [
            collider.createAabbExtents(v2.create(-41, 0), v2.create(6, 10)),
            collider.createAabbExtents(v2.create(41, 0), v2.create(6, 10)),
            collider.createAabbExtents(v2.create(81, 0), v2.create(40, 54)),
            collider.createAabbExtents(v2.create(78, 64), v2.create(23, 10)),
            collider.createAabbExtents(v2.create(-76, -22), v2.create(36, 24)),
            collider.createAabbExtents(v2.create(-72, 22), v2.create(27, 25)),
        ],
        bridgeWaterBounds: [collider.createAabbExtents(v2.create(0, 0), v2.create(5, 5))],
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(71, 0), v2.create(31, 56)),
            collider.createAabbExtents(v2.create(77, 65), v2.create(24, 10)),
            collider.createAabbExtents(v2.create(112, -30), v2.create(10, 26)),
            collider.createAabbExtents(v2.create(106, 19.5), v2.create(8, 7.25)),
            collider.createAabbExtents(v2.create(-71, 32), v2.create(27, 15)),
            collider.createAabbExtents(v2.create(-71, 16), v2.create(8, 6)),
            collider.createAabbExtents(v2.create(-75, -34), v2.create(40, 19)),
            collider.createAabbExtents(v2.create(-57, -10), v2.create(5, 11)),
            collider.createAabbExtents(v2.create(-86, -10), v2.create(5, 11)),
            collider.createAabbExtents(v2.create(-21, 0), v2.create(100, 8)),
            collider.createAabbExtents(v2.create(-109, 30), v2.create(7, 7.25)),
            collider.createAabbExtents(v2.create(0, 0), v2.create(40, 15)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(-20, 0), v2.create(100, 6)),
                color: 0x653313,
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-71, 10), v2.create(2, 9)),
                color: 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-57, -10), v2.create(2, 9)),
                color: 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-109, 30),
                    v2.create(6, 6.25),
                ),
                color: 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-86, -10), v2.create(2, 9)),
                color: 0x653313,
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(106, 19.5),
                    v2.create(7, 6.25),
                ),
                color: 0x324319,
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(70.75, 0.5),
                            v2.create(30, 54.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(77.5, 64),
                            v2.create(23, 10),
                        ),
                        collider.createAabbExtents(
                            v2.create(111, -29.5),
                            v2.create(10.5, 24.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-complex-warehouse-floor-04.img",
                    pos: v2.create(81, 10),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        // HACK: used to define a region that counts as "river town" for quests
        goreRegion: collider.createAabbExtents(v2.create(0, 10), v2.create(125, 70)),
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        mapObjects: [
            {
                type: "bunker_structure_10",
                pos: v2.create(0, 50),
                scale: 1,
                ori: 0,
            },
            {
                type: "bridge_xlg_structure_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_01",
                pos: v2.create(-71, 30),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_01",
                pos: v2.create(-56, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02",
                pos: v2.create(-96, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-68, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 3 }),
                pos: v2.create(-85, 1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({ crate_02: 1, crate_01: 3 }),
                pos: v2.create(-90, -1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_02f",
                pos: v2.create(-106.5, 32.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(-111.25, 32.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01",
                pos: v2.create(-108, 27.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_structure_01",
                pos: v2.create(-50, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(51, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: "shack_02",
                pos: v2.create(47, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "warehouse_02",
                pos: v2.create(78, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(95, 44),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_structure_02",
                pos: v2.create(50, 0),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01",
                pos: v2.create(74.5, -0.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(79.5, 0.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(106, 22),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01",
                pos: v2.create(104.5, 17.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_22",
                pos: v2.create(109.25, 17.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(85, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02",
                pos: v2.create(47, -20),
                scale: 1,
                ori: 2,
            },
            {
                type: "warehouse_02",
                pos: v2.create(86, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(72, -47),
                scale: 1,
                ori: 1,
            },
        ],
    },
    river_town_03: {
        type: "building",
        map: {
            display: true,
            shapes: [
                { 
                    collider: collider.createAabbExtents(
                        v2.create(70.75, 0.5),
                        v2.create(30, 54.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(77.5, 64),
                        v2.create(23, 10),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(111, -29.5),
                        v2.create(10.5, 24.5),
                    ),
                    color: 0x3a3a3a,
                },
                {
                    collider: collider.createAabbExtents(
                        v2.create(50, 0),
                        v2.create(4.4, 4.4),
                    ),
                    color: 0x575757,
                },
            ],
        },
        terrain: {
            bridge: { nearbyWidthMult: 1 },
            spawnPriority: 100,
        },
        bridgeLandBounds: [
            collider.createAabbExtents(v2.create(-41, 0), v2.create(6, 10)),
            collider.createAabbExtents(v2.create(41, 0), v2.create(6, 10)),
            collider.createAabbExtents(v2.create(81, 0), v2.create(40, 54)),
            collider.createAabbExtents(v2.create(78, 64), v2.create(23, 10)),
            collider.createAabbExtents(v2.create(-76, -22), v2.create(36, 24)),
            collider.createAabbExtents(v2.create(-72, 22), v2.create(27, 25)),
        ],
        bridgeWaterBounds: [collider.createAabbExtents(v2.create(0, 0), v2.create(5, 5))],
        mapObstacleBounds: [
            collider.createAabbExtents(v2.create(71, 0), v2.create(31, 56)),
            collider.createAabbExtents(v2.create(77, 65), v2.create(24, 10)),
            collider.createAabbExtents(v2.create(112, -30), v2.create(10, 26)),
            collider.createAabbExtents(v2.create(106, 19.5), v2.create(8, 7.25)),
            collider.createAabbExtents(v2.create(-71, 32), v2.create(27, 15)),
            collider.createAabbExtents(v2.create(-71, 16), v2.create(8, 6)),
            collider.createAabbExtents(v2.create(-75, -34), v2.create(40, 19)),
            collider.createAabbExtents(v2.create(-57, -10), v2.create(5, 11)),
            collider.createAabbExtents(v2.create(-86, -10), v2.create(5, 11)),
            collider.createAabbExtents(v2.create(-21, 0), v2.create(100, 8)),
            collider.createAabbExtents(v2.create(-109, 30), v2.create(7, 7.25)),
            collider.createAabbExtents(v2.create(0, 0), v2.create(40, 15)),
        ],
        mapGroundPatches: [
            {
                bound: collider.createAabbExtents(v2.create(-20, 0), v2.create(100, 6)),
                color: 0xd6d6d6, //0x653313, //path on red side
                roughness: 0.05,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-71, 10), v2.create(2, 9)),
                color: 0xd6d6d6, //0x653313, //path on red side
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(v2.create(-57, -10), v2.create(2, 9)),
                color: 0xd6d6d6, //0x653313, //path on red side
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(-109, 30),
                    v2.create(6, 6.25),
                ),
                color: 0xd6d6d6, //0x324319, //grass patch
                roughness: 0.05,
                offsetDist: 0.5,
            },
            {
                bound: collider.createAabbExtents(v2.create(-86, -10), v2.create(2, 9)),
                color: 0xd6d6d6, //0x653313, //path on red side
                roughness: 0,
                offsetDist: 1,
            },
            {
                bound: collider.createAabbExtents(
                    v2.create(106, 19.5),
                    v2.create(7, 6.25),
                ),
                color: 0xd6d6d6, //0x324319, grass patch
                roughness: 0.05,
                offsetDist: 0.5,
            },
        ],
        floor: {
            surfaces: [
                {
                    type: "grass",
                    collision: [
                        collider.createAabbExtents(v2.create(0, 0), v2.create(0, 0)),
                    ],
                },
                {
                    type: "asphalt",
                    collision: [
                        collider.createAabbExtents(
                            v2.create(70.75, 0.5),
                            v2.create(30, 54.5),
                        ),
                        collider.createAabbExtents(
                            v2.create(77.5, 64),
                            v2.create(23, 10),
                        ),
                        collider.createAabbExtents(
                            v2.create(111, -29.5),
                            v2.create(10.5, 24.5),
                        ),
                    ],
                },
            ],
            imgs: [
                {
                    sprite: "map-complex-warehouse-floor-04.img",
                    pos: v2.create(81, 10),
                    scale: 1,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        // HACK: used to define a region that counts as "river town" for quests
        goreRegion: collider.createAabbExtents(v2.create(0, 10), v2.create(125, 70)),
        ceiling: {
            zoomRegions: [],
            imgs: [],
        },
        mapObjects: [
            {
                type: "bridge_xlg_structure_01",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "barn_01x",
                pos: v2.create(-71, 30),
                scale: 1,
                ori: 2,
            },
            {
                type: "house_red_01x",
                pos: v2.create(-56, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "house_red_02x",
                pos: v2.create(-96, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: "sandbags_02",
                pos: v2.create(-68, 2),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_02", //randomObstacleType({ crate_02: 1, crate_01x: 3 }),
                pos: v2.create(-85, 1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01x", //randomObstacleType({ crate_02: 1, crate_01x: 3 }),
                pos: v2.create(-90, -1),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_02fx",
                pos: v2.create(-106.5, 32.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01x",
                pos: v2.create(-111.25, 32.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "crate_01x",
                pos: v2.create(-108, 27.25),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_structure_01_winter", //red winter statue
                pos: v2.create(-50, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01x: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: randomObstacleType({
                    container_01x: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(51, 36),
                scale: 1,
                ori: 2,
            },
            {
                type: "shack_02x",
                pos: v2.create(47, 20),
                scale: 1,
                ori: 0,
            },
            {
                type: "warehouse_02x",
                pos: v2.create(78, 40),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01x: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(95, 44),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_structure_02_winter", //blue winter statue
                pos: v2.create(50, 0),
                scale: 1,
                ori: 2,
            },
            {
                type: "crate_01x",
                pos: v2.create(74.5, -0.5),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01x",
                pos: v2.create(79.5, 0.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01x",
                pos: v2.create(106, 22),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_01x",
                pos: v2.create(104.5, 17.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: "crate_22x",
                pos: v2.create(109.25, 17.25),
                scale: 1,
                ori: 0,
                inheritOri: false,
            },
            {
                type: randomObstacleType({
                    container_01x: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(85, -13),
                scale: 1,
                ori: 1,
            },
            {
                type: randomObstacleType({
                    container_01x: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(45, -36),
                scale: 1,
                ori: 0,
            },
            {
                type: "shack_02x",
                pos: v2.create(47, -20),
                scale: 1,
                ori: 2,
            },
            {
                type: "warehouse_02x",
                pos: v2.create(86, -30),
                scale: 1,
                ori: 0,
            },
            {
                type: randomObstacleType({
                    container_01x: 1,
                    container_02: 1,
                    container_03: 1,
                }),
                pos: v2.create(72, -47),
                scale: 1,
                ori: 1,
            },
        ],
    },

    statue_structure_01_winter: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01_winter",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_01_winter",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },

    statue_structure_02_winter: {
        type: "building",
        ori: 0,
        terrain: {},
        floor: {
            surfaces: [],
            imgs: [
                {
                    sprite: "",
                    scale: 0.5,
                    alpha: 1,
                    tint: 0xffffff,
                },
            ],
        },
        ceiling: { zoomRegions: [], imgs: [] },
        mapObjects: [
            {
                type: "statue_01_winter",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
            {
                type: "statue_top_02_winter",
                pos: v2.create(0, 0),
                scale: 1,
                ori: 0,
            },
        ],
    },


    // Halloween

    campsite_faction_snow_01: createFactionSnowCampsite({}, {}),
    campsite_faction_snow_02: createFactionSnowCampsite2({}, {}),
};
