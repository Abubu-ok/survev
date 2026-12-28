import { GameConfig } from "../../gameConfig.ts";
import { util } from "../../utils/util.ts";
import { v2 } from "../../utils/v2.ts";
import type { MapDef } from "../mapDefs.ts";
import { Main, type PartialMapDef } from "./baseDefs.ts";

const mapDef: PartialMapDef = {
    mapId: GameConfig.MapId.MultiFaction,
    desc: {
        name: "Multifactions",
        icon: "img/gui/star.svg",
        buttonCss: "btn-mode-faction-multi",
        buttonText: "multi",
        backgroundImg: "img/splashes/multifactions.webp",
    },
    assets: {
        audio: [
            {
                name: "lt_assigned_01",
                channel: "ui",
            },
            {
                name: "captain_assigned_01",
                channel: "ui",
            },
            {
                name: "medic_assigned_01",
                channel: "ui",
            },
            {
                name: "marksman_assigned_01",
                channel: "ui",
            },
            {
                name: "recon_assigned_01",
                channel: "ui",
            },
            {
                name: "grenadier_assigned_01",
                channel: "ui",
            },
            {
                name: "bugler_assigned_01",
                channel: "ui",
            },
            {
                name: "last_man_assigned_01",
                channel: "ui",
            },
            {
                name: "ping_leader_01",
                channel: "ui",
            },
            {
                name: "bugle_01",
                channel: "activePlayer",
            },
            {
                name: "bugle_02",
                channel: "activePlayer",
            },
            {
                name: "bugle_03",
                channel: "activePlayer",
            },
            {
                name: "bugle_01",
                channel: "otherPlayers",
            },
            {
                name: "bugle_02",
                channel: "otherPlayers",
            },
            {
                name: "bugle_03",
                channel: "otherPlayers",
            },
            { name: "log_05", channel: "sfx" },
            { name: "vault_change_03", channel: "sfx" },
            { name: "watering_01", channel: "sfx" },
            { name: "coconut_01", channel: "sfx" },
            { name: "potato_pickup_01", channel: "ui" },
        ],
        atlases: ["loadout", "shared", "multifaction", "savannah_no_multifaction"],
    },
    biome: {
        colors: {
            background: 0x1c5b5f,
            water: 0x41a4aa,
            waterRipple: 0x96f0f6,
            beach: 0xcb7132,
            riverbank: 0xb25e24,
            grass: 0xb4b02e,
            underground: 0x3d0d03,
            playerSubmerge: 0x4e9b8f,
            playerGhillie: 0xb0ac2b,
        },
        airdrop: {
            airdropImg: "map-chute-01.img",
        },
    },
    gameMode: {
        maxPlayers: 100,
        sniperMode: true,
        botFill: { fillTo: 100 },
        factionMode: true,
        multiFactionMode: true,
        factions: 4,
    },
    /* STRIP_FROM_PROD_CLIENT:START */
    gameConfig: {
        unlocks: {
            timings: [
                {
                    type: "bunker_fortress_sublevel_01",
                    stagger: 0.2,
                    circleIdx: 1,
                    wait: 30,
                },
            ],
        },
        planes: {
            crates: [{ name: "airdrop_crate_03mf", weight: 1 }],
            timings: [
                {
                    circleIdx: 1,
                    wait: 10,
                    options: {
                        type: GameConfig.Plane.Airstrike,
                        numPlanes: [
                            { count: 4, weight: 5 },
                            { count: 5, weight: 1 },
                            { count: 6, weight: 0.1 },
                        ],
                        airstrikeZoneRad: 80,
                        wait: 1.5,
                        delay: 1,
                    },
                },
                {
                    circleIdx: 2,
                    wait: 6,
                    options: { type: GameConfig.Plane.Airdrop },
                },
                {
                    circleIdx: 2,
                    wait: 30,
                    options: {
                        type: GameConfig.Plane.Airstrike,
                        numPlanes: [
                            { count: 4, weight: 4 },
                            { count: 5, weight: 1 },
                            { count: 6, weight: 0.1 },
                        ],
                        airstrikeZoneRad: 75,
                        wait: 1.5,
                        delay: 1,
                    },
                },
                {
                    circleIdx: 2,
                    wait: 40,
                    options: {
                        type: GameConfig.Plane.Airstrike,
                        numPlanes: [
                            { count: 6, weight: 4 },
                            { count: 7, weight: 1 },
                            { count: 8, weight: 0.1 },
                        ],
                        airstrikeZoneRad: 100,
                        wait: 1.5,
                        delay: 1,
                    },
                },
                {
                    circleIdx: 3,
                    wait: 8,
                    options: {
                        type: GameConfig.Plane.Airstrike,
                        numPlanes: [
                            { count: 4, weight: 3 },
                            { count: 5, weight: 1 },
                            { count: 6, weight: 0.1 },
                        ],
                        airstrikeZoneRad: 70,
                        wait: 1.5,
                        delay: 1,
                    },
                },
                {
                    circleIdx: 4,
                    wait: 3,
                    options: { type: GameConfig.Plane.Airdrop },
                },
                {
                    circleIdx: 4,
                    wait: 21,
                    options: {
                        type: GameConfig.Plane.Airstrike,
                        numPlanes: [
                            { count: 4, weight: 2 },
                            { count: 5, weight: 1 },
                            { count: 6, weight: 0.1 },
                        ],
                        airstrikeZoneRad: 65,
                        wait: 1.5,
                        delay: 1,
                    },
                },
                {
                    circleIdx: 5,
                    wait: 6,
                    options: {
                        type: GameConfig.Plane.Airstrike,
                        numPlanes: [
                            { count: 4, weight: 1 },
                            { count: 5, weight: 1 },
                            { count: 6, weight: 0.1 },
                        ],
                        airstrikeZoneRad: 50,
                        wait: 1.5,
                        delay: 1,
                    },
                },
            ],
        },
        roles: {
            timings: [
                {
                    role: "leader",
                    circleIdx: 0,
                    wait: 50,
                },
                {
                    role: "lieutenant",
                    circleIdx: 0,
                    wait: 54,
                },
                {
                    role: "marksman",
                    circleIdx: 0,
                    wait: 58,
                },
                {
                    role: "recon",
                    circleIdx: 0,
                    wait: 62,
                },
                {
                    role: "grenadier",
                    circleIdx: 0,
                    wait: 66,
                },
                // {
                //     role: () =>
                //         util.weightedRandom([
                //             { type: "lieutenant", weight: 1 },
                //             { type: "marksman", weight: 1 },
                //             { type: "recon", weight: 1 },
                //             { type: "grenadier", weight: 1 },
                //         ]).type,
                //     circleIdx: 0,
                //     wait: 54,
                // },
                {
                    role: "medic",
                    circleIdx: 0,
                    wait: 70,
                },
                {
                    role: "bugler",
                    circleIdx: 0,
                    wait: 74,
                },
                {
                    role: "flag_man",
                    circleIdx: 0,
                    wait: 76,
                },
                {
                    // only goes to players who turned on "Paramedic, Nukr + Flag Man"
                    role: "paramedic",
                    circleIdx: 0,
                    wait: 78,
                },
            ],
        },
        bagSizes: {},
        bleedDamage: 2,
        bleedDamageMult: 1.25,
        gasDamageScaleMult: 0.0125,
    },
    lootTable: {
        tier_scopes: [
            { name: "4xscope", count: 1, weight: 5 },
            { name: "8xscope", count: 1, weight: 1 }, // ?
            { name: "15xscope", count: 1, weight: 0.02 }, // ?
        ],
        tier_crow_case_skin: [
            { name: "tier_outfits", count: 1, weight: 0.5 },
            { name: "outfitWheat", count: 1, weight: 0.5 },
        ],
        tier_crow_case_melee: [
            { name: "crowbar", count: 1, weight: 9 },
            { name: "sledgehammer", count: 1, weight: 1 },
        ],
        tier_perks: [
            { name: "firepower", count: 1, weight: 1 },
            { name: "windwalk", count: 1, weight: 1 },
            { name: "endless_ammo", count: 1, weight: 1 },
            { name: "steelskin", count: 1, weight: 1 },
            { name: "splinter", count: 1, weight: 1 },
            { name: "small_arms", count: 1, weight: 1 },
            { name: "takedown", count: 1, weight: 1 },
            { name: "field_medic", count: 1, weight: 1 },
            { name: "tree_climbing", count: 1, weight: 1 },
            { name: "scavenger", count: 1, weight: 1 },
            { name: "chambered", count: 1, weight: 1 },
            { name: "martyrdom", count: 1, weight: 1 },
            { name: "self_revive", count: 1, weight: 1 },
            { name: "bonus_9mm", count: 1, weight: 1 },
            { name: "bonus_45", count: 1, weight: 1 },
            { name: "high_velocity", count: 1, weight: 1 },
            { name: "amped_explosives", count: 1, weight: 1 },
        ],
        tier_throwables: [
            { name: "frag", count: 2, weight: 1 },
            { name: "smoke", count: 1, weight: 1 },
            { name: "strobe", count: 1, weight: 0.2 },
            { name: "mirv", count: 2, weight: 0.05 },
        ],
        tier_airdrop_throwables: [
            { name: "strobe", count: 1, weight: 1 },
            { name: "mirv", count: 2, weight: 1 },
        ],
        tier_ammo: [
            { name: "9mm", count: 30, weight: 3 },
            { name: "45acp", count: 30, weight: 3 },
            { name: "762mm", count: 30, weight: 3 },
            { name: "556mm", count: 30, weight: 3 },
        ],
        tier_armor: [
            { name: "helmet01", count: 1, weight: 4 },
            { name: "helmet02", count: 1, weight: 4 },
            { name: "helmet03", count: 1, weight: 0.2 },
            { name: "chest01", count: 1, weight: 6 },
            { name: "chest02", count: 1, weight: 4 },
            { name: "chest03", count: 1, weight: 0.2 },
        ],
        tier_airdrop_ammo: [
            { name: "9mm", count: 30, weight: 3 },
            { name: "45acp", count: 30, weight: 3 },
            { name: "762mm", count: 30, weight: 3 },
            { name: "556mm", count: 30, weight: 3 },
        ],
        tier_chest: [
            { name: "mk12", count: 1, weight: 0.55 },
            { name: "scar", count: 1, weight: 0.27 },
            { name: "mosin", count: 1, weight: 0.55 },
            { name: "m39", count: 1, weight: 0.55 },
            { name: "sr25", count: 1, weight: 0.55 },
            { name: "mk14ebr", count: 1, weight: 0.45 },
            { name: "sv98", count: 1, weight: 0.1 },
            { name: "helmet02", count: 1, weight: 1 },
            { name: "helmet03", count: 1, weight: 0.25 },
            { name: "chest02", count: 1, weight: 1 },
            { name: "chest03", count: 1, weight: 0.25 },
            { name: "4xscope", count: 1, weight: 0.5 },
            { name: "8xscope", count: 1, weight: 0.25 },
        ],
        tier_hatchet: [
            { name: "vss", count: 1, weight: 1 },
            { name: "svd", count: 1, weight: 1 },
            { name: "l86", count: 1, weight: 1 },
            { name: "sr25", count: 1, weight: 1 },
        ],
        tier_outfit_crate: [
            { name: "outfitVerde", count: 1, weight: 1},
            { name: "outfitWoodland", count: 1, weight: 2},
            { name: "outfitCamo", count: 1, weight: 2},
            { name: "outfitKhaki", count: 1, weight: 2},
            { name: "outfitKeyLime", count: 1, weight: 3},
            { name: "outfitGhillie", count: 1, weight: 0.01},
            { name: "outfitWheat", count: 1, weight: 3 },
        ],
        tier_guns: [
            { name: "scar", count: 1, weight: 1 },
            { name: "scorpion", count: 1, weight: 1 },
            { name: "mp5", count: 1, weight: 5 },
            { name: "mac10", count: 1, weight: 6 },
            { name: "ump9", count: 1, weight: 3 },
            { name: "m1a1", count: 1, weight: 5 },
            { name: "ot38", count: 1, weight: 4 },
            { name: "colt45", count: 1, weight: 4 },
            { name: "m9", count: 1, weight: 9 },
            { name: "m1911", count: 1, weight: 9 },
            { name: "no2mk5", count: 1, weight: 0.145, preload: true, },
            { name: "no2mk5_dual", count: 1, weight: 0.0025, preload: true, },
            { name: "model94", count: 1, weight: 6 }, // ?
            { name: "blr", count: 1, weight: 6 }, // ?
            { name: "scout_elite", count: 1, weight: 3 }, // ?
            { name: "mk12", count: 1, weight: 2 }, // ?
            { name: "m39", count: 1, weight: 2 }, // ?
            { name: "sr25", count: 1, weight: 2 },
            { name: "mk14ebr", count: 1, weight: 1 },
            { name: "vss", count: 1, weight: 1.5 }, // ?
            { name: "mosin", count: 1, weight: 0.75 }, // ?
            { name: "mkg45", count: 1, weight: 0.75 }, // ?
            { name: "l86", count: 1, weight: 0.75 }, // ?
            { name: "svd", count: 1, weight: 0.75 }, // ?
            { name: "garand", count: 1, weight: 0.45 }, // ?
            { name: "sw500", count: 1, weight: 0.09 },
            { name: "barrett", count: 1, weight: 0.06 },
            { name: "scarssr", count: 1, weight: 0.06 },
            { name: "awc", count: 1, weight: 0.06 },
            { name: "sv98", count: 1, weight: 0.09 }, // ?
        ],
        tier_toilet: [
            { name: "tier_guns", count: 1, weight: 0.1 },
            { name: "tier_scopes", count: 1, weight: 0.05 },
            { name: "tier_medical", count: 1, weight: 0.6 },
            {
                name: "tier_throwables",
                count: 1,
                weight: 0.05,
            },
            {
                name: "tier_faction_outfits",
                count: 1,
                weight: 0.025,
            },
        ],
        tier_container: [
            { name: "tier_guns", count: 1, weight: 0.29 },
            { name: "tier_ammo", count: 1, weight: 0.04 },
            { name: "tier_scopes", count: 1, weight: 0.15 },
            { name: "tier_armor", count: 1, weight: 0.1 },
            {
                name: "tier_medical",
                count: 1,
                weight: 0.17,
            },
            {
                name: "tier_throwables",
                count: 1,
                weight: 0.05,
            },
            { name: "tier_packs", count: 1, weight: 0.09 },
            {
                name: "tier_faction_outfits",
                count: 1,
                weight: 0.035,
            },
        ],
        tier_medical: [
            { name: "bandage", count: 5, weight: 16 },
            { name: "healthkit", count: 1, weight: 4 },
            { name: "soda", count: 1, weight: 15 },
            { name: "painkiller", count: 1, weight: 5 },
            { name: "frag", count: 1, weight: 2 },
        ],
        tier_airdrop_uncommon: [
            { name: "sr25", count: 1, weight: 2 },
            { name: "mk14ebr", count: 1, weight: 2.5 },
            { name: "mk12", count: 1, weight: 2.5 },
            { name: "scar", count: 1, weight: 0.75 },
            { name: "mosin", count: 1, weight: 2.5 },
            { name: "m39", count: 1, weight: 2.5 },
            { name: "m9", count: 1, weight: 0.01 },
            { name: "flare_gun", count: 1, weight: 0.5 },
            { name: "mkg45", count: 1, weight: 2.5 }, // !
            { name: "vss", count: 1, weight: 2.5 }, // !
            { name: "l86", count: 1, weight: 0.75 }, // ?
            { name: "svd", count: 1, weight: 0.75 }, // ?
            { name: "sw500", count: 1, weight: 0.25 },
            { name: "barrett", count: 1, weight: 0.075 },
            { name: "scarssr", count: 1, weight: 0.075 },
            { name: "awc", count: 1, weight: 0.075 },
            { name: "sv98", count: 1, weight: 0.2 }, // ?
        ],
        tier_airdrop_rare: [
            { name: "garand", count: 1, weight: 6 },
            { name: "sw500", count: 1, weight: 2 },
            { name: "barrett", count: 1, weight: 1.5 },
            { name: "awc", count: 1, weight: 1.5 },
            { name: "scarssr", count: 1, weight: 1.5 },
            { name: "sv98", count: 1, weight: 3 },
            { name: "scorpion", count: 1, weight: 5 }, // ?
            { name: "ots38_dual", count: 1, weight: 4.5 },
        ],
        tier_airdrop_melee: [
            { name: "", count: 1, weight: 2 },
            { name: "tier_katanas", count: 1, weight: 3 },
            { name: "naginata", count: 1, weight: 1 },
            { name: "fireaxe", count: 1, weight: 1 },
            { name: "sledgehammer", count: 1, weight: 1 },
            { name: "pan", count: 1, weight: 0.5 },
        ],
        tier_airdrop_outfits: [
            { name: "", count: 1, weight: 25 },
            { name: "outfitHeaven", count: 1, weight: 1 },
            {
                name: "outfitGhillie",
                count: 1,
                weight: 0.5,
            },
        ],
        tier_airdrop_scopes: [
            { name: "", count: 1, weight: 12 },
            { name: "4xscope", count: 1, weight: 5 },
            { name: "8xscope", count: 1, weight: 1 },
            { name: "15xscope", count: 1, weight: 0.01 },
        ],
        tier_mf_airdrop_uncommon: [
            { name: "vector", count: 1, weight: 2 },
            { name: "vss", count: 1, weight: 2 },
            { name: "m39", count: 1, weight: 2 },
            { name: "mk12", count: 1, weight: 2 },
            { name: "saiga", count: 1, weight: 2 },
            { name: "scout_elite", count: 1, weight: 2 },
            { name: "bar", count: 1, weight: 2 },
            { name: "scar", count: 1, weight: 1.5 },
            { name: "mosin", count: 1, weight: 1 },
            { name: "qbb97", count: 1, weight: 1 },
            { name: "deagle", count: 1, weight: 1 },
            { name: "ots38_dual", count: 1, weight: 1 },
            { name: "garand", count: 1, weight: 0.5 },
            { name: "sv98", count: 1, weight: 0.5 },
            { name: "m9", count: 1, weight: 0.01 },
        ],
        tier_mf_airdrop_rare: [
            { name: "scorpion", count: 1, weight: 3 },
            { name: "m4a1", count: 1, weight: 3 },
            { name: "grozas", count: 1, weight: 3 },
            { name: "awc", count: 1, weight: 2.25 },
            { name: "garand", count: 1, weight: 2 },
            { name: "ots38_dual", count: 1, weight: 2 },
            { name: "spas16", count: 1, weight: 2 },
            { name: "sv98", count: 1, weight: 2 },
            { name: "barrett", count: 1, weight: 0.5 },
            { name: "ash12", count: 1, weight: 0.5 },
            { name: "p30l_dual", count: 1, weight: 0.5 },
            { name: "deagle_dual", count: 1, weight: 0.5 },
            { name: "pkp", count: 1, weight: 0.25 },
            { name: "m249", count: 1, weight: 0.25 },
        ],
        tier_mf_airdrop_mythic: [
            { name: "usas", count: 1, weight: 1 },
            { name: "scarssr", count: 1, weight: 1 },
            { name: "sv98", count: 1, weight: 1 },
            { name: "deagle_dual", count: 1, weight: 1 },
            { name: "p30l_dual", count: 1, weight: 1 },
            { name: "pkp", count: 1, weight: 1.5 },
            { name: "m249", count: 1, weight: 1.5 },
            { name: "barrett", count: 1, weight: 1 },
            { name: "awc", count: 1, weight: 0.75 },
        ],
        tier_mf_airdrop_melee: [
            { name: "", count: 1, weight: 2 },
            { name: "tier_katanas", count: 1, weight: 3 },
            { name: "naginata", count: 1, weight: 1 },
            { name: "fireaxe", count: 1, weight: 1 },
            { name: "sledgehammer", count: 1, weight: 1 },
            { name: "pan", count: 1, weight: 0.5 },
        ],
        tier_mf_airdrop_melee_light: [
            { name: "", count: 1, weight: 2 },
            { name: "falchion", count: 1, weight: 3 },
            { name: "falchion_cobalt", count: 1, weight: 1 },
            { name: "cutlass", count: 1, weight: 2 },
        ],
        tier_mf_airdrop_outfits: [
            { name: "", count: 1, weight: 10 },
            { name: "outfitGalaxy", count: 1, weight: 4 },
            { name: "outfitHeaven", count: 1, weight: 4 },
            { name: "outfitGhillie", count: 1, weight: 0.5, },
        ],
        tier_mf_airdrop_scopes: [
            { name: "", count: 1, weight: 12 },
            { name: "4xscope", count: 1, weight: 8 },
            { name: "8xscope", count: 1, weight: 2 },
            { name: "15xscope", count: 1, weight: 0.1 },
        ],
        tier_ammo_crate: [
            { name: "9mm", count: 60, weight: 3 },
            { name: "762mm", count: 60, weight: 3 },
            { name: "556mm", count: 60, weight: 3 },
            { name: "12gauge", count: 10, weight: 3 },
            { name: "45acp", count: 30, weight: 3 },
            { name: "50AE", count: 21, weight: 1 },
            { name: "308sub", count: 5, weight: 1 },
        ],
        tier_mansion_floor: [{ name: "outfitCamo", count: 1, weight: 1 }],
        tier_conch: [{ name: "outfitKeyLime", count: 1, weight: 1 }],
        tier_chrys_01: [
            {
                name: "outfitCarbonFiber",
                count: 1,
                weight: 1,
            },
        ],
        tier_fortress: [
            { name: "saiga", count: 1, weight: 1 },
            { name: "vss", count: 1, weight: 1 },
            { name: "scorpion", count: 1, weight: 1 },
            { name: "garand", count: 1, weight: 1 },
            { name: "mk12", count: 1, weight: 1 },
            { name: "deagle", count: 1, weight: 1 },
        ],
        tier_fortress_weapon: [
            { name: "saiga", count: 1, weight: 5 },
            { name: "awc", count: 1, weight: 1 },
            { name: "scarssr", count: 1, weight: 1 },
            { name: "ash12", count: 1, weight: 5 },
            { name: "sv98", count: 1, weight: 5 },
            { name: "m9", count: 1, weight: 0.5 },
        ],
        tier_safe: [
            { name: "tier_airdrop_uncommon", count: 1, weight: 9 },
            { name: "tier_airdrop_rare", count: 1, weight: 1 },
        ],
        tier_faction_fortress_melee: [
            { name: "tier_katanas", count: 1, weight: 4},
            { name: "fireaxe", count: 1, weight: 20},
            { name: "naginata", count: 1, weight: 1},
            { name: "sledgehammer", count: 1, weight: 0.1},
        ],
        tier_flare_gun_pillbox: [
            { name: "no2mk5", count: 1, weight: 1},
        ],
        // the gold statues and the cloud bunker's mystery crate, as on the other 25v25v25v25 maps and Savannah
        tier_statue_gold: [
            { name: "tier_throwables", count: 2, weight: 1 },
            { name: "tier_airdrop_scopes", count: 1, weight: 1 },
        ],
        tier_statue_gold_perks: [{ name: "", count: 1, weight: 1 }],
        tier_statue_gold_potato: [{ name: "", count: 1, weight: 1 }],
        tier_perks_rare: [
            { name: "windwalk", count: 1, weight: 1 },
            { name: "high_velocity", count: 1, weight: 1 },
            { name: "amped_explosives", count: 1, weight: 1 },
            { name: "splinter", count: 1, weight: 1 },
            { name: "small_arms", count: 1, weight: 1 },
            { name: "takedown", count: 1, weight: 1 },
            { name: "bonus_22", count: 1, weight: 1 },
            { name: "bonus_9mm", count: 1, weight: 1 },
            { name: "bonus_45", count: 1, weight: 1 },
        ],
        tier_cloud_mystery: [
            { name: "p90", count: 1, weight: 1 },
            { name: "american180", count: 1, weight: 1 },
            { name: "marlin25mg", count: 1, weight: 1 },
            { name: "hdm_dual", count: 1, weight: 1 },
            { name: "fiveseven_dual", count: 1, weight: 1 },
        ],
    },
    mapGen: {
        map: {
            baseWidth: 512,
            baseHeight: 512,
            scale: { small: 1.5, large: 1.5 },
            extension: 250, //112
            shoreInset: 48,
            grassInset: 18,
            rivers: {
                lakes: [
                    {
                        odds: 1,
                        innerRad: 115,
                        outerRad: 140,
                        centerObj: "lake_complex_01sv",
                        noRiverObjs: false,
                        spawnBound: {
                            pos: v2.create(0.50, 0.50),
                            rad: 20,
                        },
                    },
                ],
                weights: [
                    { weight: 1, widths: [20] },
                    { weight: 1, widths: [20] },
                ],
                smoothness: 0.15,
            },
        },
        places: [
            { 
                name: "Lakeside", 
                pos: v2.create(0.51, 0.5) 
            },
            {
                name: "Fowl Forest",
                pos: v2.create(0.84, 0.18),
            },
            { 
                name: "Tarkhany", 
                pos: v2.create(0.21, 0.79) 
            },
            {
                name: "Ytyk-Kyuyol",
                pos: v2.create(0.25, 0.25),
            },
            {
                name: "Pineapple",
                pos: v2.create(0.81, 0.85),
            },
        ],
        bridgeTypes: {
            medium: "bridge_md_structure_01",
            large: "bridge_lg_structure_01",
            xlarge: "bridge_xlg_structure_01",
        },
        customSpawnRules: {
            locationSpawns: [
                {
                    type: "logging_complex_01fsv",
                    pos: v2.create(0.15, 0.85),
                    rad: 40,
                    retryOnFailure: true,
                },
                {
                    type: "club_complex_01f",
                    pos: v2.create(0.75, 0.25),
                    rad: 40,
                    retryOnFailure: true,
                },
                {
                    type: "faction_base_red_sv",
                    pos: v2.create(0.25, 0.25),
                    rad: 30,
                    retryOnFailure: true,
                },
                {
                    type: "faction_base_blue_sv",
                    pos: v2.create(0.75, 0.25),
                    rad: 30,
                    retryOnFailure: true,
                },
                {
                    type: "faction_base_green_sv",
                    pos: v2.create(0.25, 0.75),
                    rad: 30,
                    retryOnFailure: true,
                },
                {
                    type: "faction_base_orange_sv",
                    pos: v2.create(0.75, 0.75),
                    rad: 30,
                    retryOnFailure: true,
                },
            ],
            placeSpawns: [],
        },
        densitySpawns: [
            {
                stone_01: 72,
                barrel_01: 48,
                propane_01: 24,
                stone_07: 6,
                crate_01: 70,
                crate_02f: 7,
                crate_22: 7,
                crate_19f: 7,
                crate_23f: 7,
                crate_03: 10,
                crate_21b: 3,
                bush_01sv: 48,
                tree_01sv: 48,
                hedgehog_01: 24,
                tree_12: 24,
                container_01: 5,
                container_02: 5,
                container_03: 5,
                container_04: 5,
                shack_01: 7,
                outhouse_01: 5,
                loot_tier_1: 30,
                loot_tier_beach: 4,
            },
        ],
        fixedSpawns: [
            {
                grassy_cover_01: { small: 6, large: 7 },
                grassy_cover_02: { small: 6, large: 7 },
                grassy_cover_03: { small: 6, large: 7 },
                grassy_cover_complex_01: { small: 2, large: 3 },
                brush_clump_01: { small: 9, large: 11 },
                brush_clump_02: { small: 9, large: 11 },
                brush_clump_03: { small: 9, large: 11 },
                perch_01: { small: 9, large: 11 },
                kopje_patch_01: { small: 1, large: 2 },
                savannah_patch_01: { small: 3, large: 4 },
                chest_03sv: 1,
                mil_crate_05: { small: 6, large: 8 },
                bunker_structure_01sv: 1,
                //faction stuff
                warehouse_01f: 6,
                house_red_01: 6,
                house_red_02: 6,
                barn_01: 5,
                barn_02: 1,
                bank_01: 1,
                police_01: 1,
                teahouse_complex_01fsv: 2,
                hut_01: 8,
                hut_02: 1,
                shack_03a: 5,
                shack_03b: 6,
                greenhouse_01: 1,
                cache_01sv: 2,
                cache_02sv: 1,
                cache_07f: 1,
                mansion_structure_01: 1,
                bunker_structure_02: 1,
                bunker_structure_03: 1,
                bunker_structure_04: 1,
                warehouse_complex_01: 1,
                chest_01: 1,
                mil_crate_02: { odds: 1 },
                tree_02: 6,
            },
        ],
        randomSpawns: [],
        spawnReplacements: [
            {
                tree_01: "tree_01sv",
                bush_01: "bush_01sv",
                stone_03: "stone_03sv",
            },
        ],
        importantSpawns: [
            "lake_complex_01",
            "police_01",
            "bank_01",
            "mansion_structure_01",
            "warehouse_complex_01",
            "logging_complex_01f",
            "club_complex_01f",
        ],
    },
    /* STRIP_FROM_PROD_CLIENT:END */
};

export const FactionMultiSavannah = util.mergeDeep({}, Main, mapDef) as MapDef;
