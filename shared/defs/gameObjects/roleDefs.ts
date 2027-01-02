import { FactionTeam, type InventoryItem } from "../../gameConfig.ts";
import { type DeepPartial, util } from "../../utils/util.ts";
import type { MapIndicatorDef } from "./itemTypes.ts";

type BasicRoleWeapon = {
    type: string;
    ammo: number;
    /** guns only, fill inventory to the max of the respective ammo */
    fillInv?: boolean;
};
/**
 * a role weapon not only needs to be conditionally defined depending on what team the player with the role is,
 * but it also needs to be able to be randomly chosen to satisfy the requirements of certain roles like marksman
 */
type RoleWeapon = BasicRoleWeapon | ((teamcolor: FactionTeam) => BasicRoleWeapon);

export function getTeamWeapon(
    colorToWeaponMap: Record<FactionTeam, BasicRoleWeapon>,
    teamcolor: FactionTeam,
): BasicRoleWeapon {
    return colorToWeaponMap[teamcolor];
}

export function getTeamHelmet(
    colorToHelmetMap: Record<FactionTeam, string>,
    teamcolor: FactionTeam,
) {
    return colorToHelmetMap[teamcolor];
}

type DefaultItems = {
    weapons: [RoleWeapon, RoleWeapon, RoleWeapon, RoleWeapon];
    backpack: string;
    helmet: string | ((teamcolor: FactionTeam) => string);
    chest: string;
    outfit: string | ((teamcolor: FactionTeam) => string);
    noDropOutfit?: boolean;
    inventory: Partial<Record<InventoryItem, number>>;
};

export interface RoleDef {
    type: "role";
    announce: boolean;
    killFeed?: {
        assign?: boolean;
        dead?: boolean;
        color?: string;
    };
    sound: {
        assign?: string;
        dead?: string;
    };

    mapIcon?: {
        alive: string;
        dead?: string;
    };
    defaultItems?: DefaultItems;
    perks?: (string | (() => string))[];
    // "Buffed Roles" on the home page: these replace the normal perks / backpack / weapons (by slot)
    buffedPerks?: (string | (() => string))[];
    /** perks the role always has that never show in the perk bar (and don't take a perk slot) */
    hiddenPerks?: string[];
    buffedBackpack?: string;
    buffedWeapons?: Partial<Record<number, BasicRoleWeapon>>;
    /** only handed to players who turned this role on from the home page */
    optIn?: boolean;
    mapIndicator?: MapIndicatorDef;
    visorImg?: {
        baseSprite: string;
        spriteScale: number;
    };
    guiImg?: string;
    color?: number;
}

export function createDefaultItems(e: DeepPartial<DefaultItems>): DefaultItems {
    const defaultItems: DefaultItems = {
        weapons: [
            { type: "", ammo: 0 },
            { type: "", ammo: 0 },
            { type: "", ammo: 0 },
            { type: "", ammo: 0 },
        ],
        backpack: "",
        helmet: "",
        chest: "",
        outfit: "",
        // perks: [] as Array<{ type: string; droppable?: boolean }>,
        inventory: {
            "9mm": 0,
            "762mm": 0,
            "556mm": 0,
            "12gauge": 0,
            "50AE": 0,
            "308sub": 0,
            flare: 0,
            "45acp": 0,
            "227fury": 0,
            "22": 0,
            "40mm": 0,
            frag: 0,
            smoke: 0,
            strobe: 0,
            mirv: 0,
            snowball: 0,
            potato: 0,
            bandage: 0,
            healthkit: 0,
            soda: 0,
            painkiller: 0,
            "1xscope": 1,
            "2xscope": 0,
            "4xscope": 0,
            "8xscope": 0,
            "15xscope": 0,
        },
    };
    return util.mergeDeep(defaultItems, e || {});
}

export const RoleDefs: Record<string, RoleDef> = {
    leader: {
        type: "role",
        announce: true,
        killFeed: { assign: true, dead: true },
        sound: {
            assign: "leader_assigned_01",
            dead: "leader_dead_01",
        },
        mapIcon: {
            alive: "player-star.img",
            dead: "skull-leader.img",
        },
        perks: ["leadership"],
        // (plus Indomitable Spirit while the team is losing badly, see Player.updateBuffedCommander)
        buffedWeapons: { 1: { type: "flare_gun_dual", ammo: 2 } },
        defaultItems: createDefaultItems({
            weapons: [
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: { type: "m1014", ammo: 8, fillInv: true },
                            [FactionTeam.Blue]: { type: "an94", ammo: 45, fillInv: true },
                            [FactionTeam.Green]: { type: "aek972", ammo: 30, fillInv: true },
                            [FactionTeam.Orange]: { type: "ar19", ammo: 35, fillInv: true },
                        },
                        teamcolor,
                    ),
                { type: "flare_gun", ammo: 1 },
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: { type: "machete_taiga", ammo: 0 },
                            [FactionTeam.Blue]: { type: "kukri_trad", ammo: 0 },
                            [FactionTeam.Green]: { type: "cutlass_covert", ammo: 0 },
                            [FactionTeam.Orange]: { type: "falchion_woodland", ammo: 0 },
                        },
                        teamcolor,
                    ),
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet04_leader",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedLeader",
                    [FactionTeam.Blue]: "outfitBlueLeader",
                    [FactionTeam.Green]: "outfitGreenLeader",
                    [FactionTeam.Orange]: "outfitOrangeLeader",
                })[teamcolor],
            noDropOutfit: true,
            inventory: {
                "8xscope": 1,
                bandage: 10,
                healthkit: 1,
            },
        }),
    },
    captain: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "captain_assigned_01" },
        mapIcon: {
            alive: "player-captain.img",
            dead: "skull-captain.img",
        },
        perks: ["assume_leadership", "firepower", "underpressure"],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                { type: "", ammo: 0 },
                { type: "", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet04_captain",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedLeader",
                    [FactionTeam.Blue]: "outfitBlueLeader",
                    [FactionTeam.Green]: "outfitGreenLeader",
                    [FactionTeam.Orange]: "outfitOrangeLeader",
                })[teamcolor],
            noDropOutfit: true,
            inventory: {
                "8xscope": 1,
                bandage: 10,
                healthkit: 1,
                soda: 2,
            },
        }),
    },
    lieutenant: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "lt_assigned_01" },
        perks: ["firepower", "underpressure"],
        buffedPerks: [
            "firepower",
            "underpressure",
            () =>
                util.weightedRandom([
                    { type: "bonus_assault", weight: 0.85 },
                    { type: "ap_rounds", weight: 0.15 },
                ]).type,
        ],
        buffedBackpack: "backpack04",
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: { type: "m4a1", ammo: 40, fillInv: true },
                            [FactionTeam.Blue]: { type: "grozas", ammo: 40, fillInv: true },
                            [FactionTeam.Green]: { type: "scar", ammo: 30, fillInv: true },
                            [FactionTeam.Orange]: { type: "vss", ammo: 30, fillInv: true },
                        },
                        teamcolor,
                    ),
                { type: "spade_assault", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_lt",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                "4xscope": 1,
                bandage: 10,
                healthkit: 1,
                soda: 2,
            },
        }),
    },
    medic: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "medic_assigned_01" },
        mapIcon: {
            alive: "player-medic.img",
            dead: "skull-medic.img",
        },
        perks: ["aoe_heal", "self_revive"],
        buffedPerks: ["aoe_heal", "self_revive", "field_medic"],
        buffedBackpack: "backpack04",
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                { type: "", ammo: 0 },
                { type: "bonesaw_rusted", ammo: 0 },
                { type: "smoke", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet04_medic",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                "4xscope": 1,
                bandage: 30,
                healthkit: 4,
                painkiller: 4,
                soda: 15,
                smoke: 6,
            },
        }),
    },
    /**
     * Opt-in role ("Paramedic Role" on the home page). Carries downed teammates out of the fight:
     * next to a downed teammate they can Revive or Carry (the Carry key, H by default).
     */
    paramedic: {
        type: "role",
        announce: true,
        optIn: true,
        killFeed: { assign: true },
        sound: { assign: "medic_assigned_01" },
        perks: ["trauma_care", "windwalk"],
        defaultItems: createDefaultItems({
            weapons: [
                // the primary slot is left alone: whatever they carry, or free to pick something up
                { type: "", ammo: 0 },
                { type: "p30l_paramedic", ammo: 15, fillInv: true },
                { type: "", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet04_paramedic",
            chest: "chest03",
            inventory: {
                "4xscope": 1,
                bandage: 15,
                healthkit: 2,
            },
        }),
    },
    marksman: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "marksman_assigned_01" },
        perks: ["targeting"],
        buffedPerks: [
            "targeting",
            () =>
                util.weightedRandom([
                    { type: "chambered", weight: 1 },
                    { type: "high_velocity", weight: 1 },
                ]).type,
        ],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: util.weightedRandom([
                                { type: "l86", ammo: 30, fillInv: true, weight: 0.9 },
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 0.1 },
                            ]),
                            [FactionTeam.Blue]: util.weightedRandom([
                                { type: "svd", ammo: 10, fillInv: true, weight: 0.9 },
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 0.1 },
                            ]),
                            [FactionTeam.Green]: util.weightedRandom([
                                { type: "mk14ebr", ammo: 20, fillInv: true, weight: 0.9 },
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 0.1 },
                            ]),
                            [FactionTeam.Orange]: util.weightedRandom([
                                { type: "sr25", ammo: 20, fillInv: true, weight: 0.9 },
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 0.1 },
                            ]),
                        },
                        teamcolor,
                    ),
                { type: "kukri_sniper", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_marksman",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                "8xscope": 1,
                bandage: 5,
            },
        }),
    },
    recon: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "recon_assigned_01" },
        perks: ["small_arms"],
        buffedPerks: ["small_arms", "tree_climbing"],
        buffedWeapons: { 1: { type: "p30l_dual", ammo: 30, fillInv: true } },
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                { type: "glock_dual", ammo: 34, fillInv: true },
                { type: "crowbar_recon", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_recon",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                "4xscope": 1,
                soda: 6,
                bandage: 5,
            },
        }),
    },
    grenadier: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "grenadier_assigned_01" },
        perks: ["flak_jacket"],
        buffedPerks: [
            "flak_jacket",
            () =>
                util.weightedRandom([
                    { type: "fabricate", weight: 1 },
                    { type: "amped_explosives", weight: 1 },
                ]).type,
        ],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                util.weightedRandom([
                    { type: "saiga", ammo: 5, fillInv: true, weight: 0.8, },
                    { type: "t148e1", ammo: 3, fillInv: true, weight: 0.2, },
                ]),
                { type: "katana", ammo: 0 },
                { type: "mirv", ammo: 10 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_grenadier",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                mirv: 10,
                frag: 15,
                "4xscope": 1,
                bandage: 5,
            },
        }),
    },
    bugler: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "bugler_assigned_01" },
        perks: ["inspiration", "final_bugle"],
        buffedPerks: ["inspiration", "final_bugle", "endless_ammo"],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                { type: "bugle", ammo: 1 },
                { type: "pan", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_bugler",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                "4xscope": 1,
                bandage: 5,
            },
        }),
    },
    // cheers the team on: swinging the flag (Rally) speeds up nearby allies' attacks, and on death the flag is
    // planted (Hold the Line). The flag is their only melee and can't be dropped, but it's quick to run with.
    // Opt-in, like the paramedic: only people who ticked "Paramedic, Nukr + Flag Man", and bots if anyone did
    flag_man: {
        type: "role",
        announce: true,
        optIn: true,
        killFeed: { assign: true },
        sound: { assign: "lt_assigned_01" },
        perks: ["rally", "planted_flag"],
        buffedPerks: ["rally", "planted_flag", "endless_ammo"],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                { type: "", ammo: 0 },
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: { type: "flag_red", ammo: 0 },
                            [FactionTeam.Blue]: { type: "flag_blue", ammo: 0 },
                            [FactionTeam.Green]: { type: "flag_green", ammo: 0 },
                            [FactionTeam.Orange]: { type: "flag_orange", ammo: 0 },
                        },
                        teamcolor,
                    ),
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_flag_man",
            chest: "chest03",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedSoldier",
                    [FactionTeam.Blue]: "outfitBlueSoldier",
                    [FactionTeam.Green]: "outfitGreenSoldier",
                    [FactionTeam.Orange]: "outfitOrangeSoldier",
                })[teamcolor],
            inventory: {
                "4xscope": 1,
                bandage: 5,
            },
        }),
    },
    last_man: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "last_man_assigned_01" },
        mapIcon: {
            alive: "player-last-man.img",
            dead: "skull-last-man.img",
        },
        perks: [
            "steelskin",
            () =>
                util.weightedRandom([
                    { type: "ap_rounds", weight: 1 },
                    { type: "splinter", weight: 1 },
                ]).type,
            "takedown",
            () =>
                util.weightedRandom([
                    { type: "windwalk", weight: 1 },
                    { type: "field_medic", weight: 1 },
                ]).type,
        ],
        buffedPerks: ["steelskin", "ap_rounds", "splinter", "takedown", "windwalk", "field_medic", "lifeline"],
        // Belt Fed: an automatic that's run its mag dry keeps firing straight out of the backpack
        hiddenPerks: ["belt_fed"],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: util.weightedRandom([
                                { type: "m249", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                            [FactionTeam.Blue]: util.weightedRandom([
                                { type: "m249", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                            [FactionTeam.Green]: util.weightedRandom([
                                { type: "m249", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                            [FactionTeam.Orange]: util.weightedRandom([
                                { type: "m249", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                        },
                        teamcolor,
                    ),
                { type: "", ammo: 0 },
                { type: "mirv", ammo: 8 },
            ],
            backpack: "backpack04",
            helmet: (teamcolor: FactionTeam) =>
                getTeamHelmet(
                    {
                        [FactionTeam.Red]: "helmet04_last_man_red",
                        [FactionTeam.Blue]: "helmet04_last_man_blue",
                        [FactionTeam.Green]: "helmet04_last_man_green",
                        [FactionTeam.Orange]: "helmet04_last_man_orange",
                    },
                    teamcolor,
                ),
            chest: "chest04",
            inventory: {
                mirv: 8,
                "8xscope": 1,
                bandage: 10,
                healthkit: 1,
                soda: 2,
            },
        }),
    },
    // the other half of the last two standing: no Cast Ironskin and no machine gun, but explosives that never run out
    lone_nukr: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "last_man_assigned_01" },
        mapIcon: {
            alive: "player-lone-nukr.img",
            dead: "skull-lone-nukr.img",
        },
        perks: ["takedown", "flak_jacket", "amped_explosives", "fabricate", "windwalk"],
        buffedPerks: [
            "takedown",
            "flak_jacket",
            "amped_explosives",
            "fabricate",
            "windwalk",
            "field_medic",
            "lifeline",
        ],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                { type: "usas", ammo: 10, fillInv: true },
                { type: "", ammo: 0 },
                { type: "mirv", ammo: 8 },
            ],
            backpack: "backpack04",
            helmet: (teamcolor: FactionTeam) =>
                getTeamHelmet(
                    {
                        [FactionTeam.Red]: "helmet04_lone_nukr_red",
                        [FactionTeam.Blue]: "helmet04_lone_nukr_blue",
                        [FactionTeam.Green]: "helmet04_lone_nukr_green",
                        [FactionTeam.Orange]: "helmet04_lone_nukr_orange",
                    },
                    teamcolor,
                ),
            chest: "chest04",
            inventory: {
                mirv: 8,
                frag: 12,
                "8xscope": 1,
                bandage: 10,
                healthkit: 1,
                soda: 2,
            },
        }),
    },
    woods_king: {
        type: "role",
        announce: false,
        killFeed: { dead: true, color: "#12ff00" },
        sound: { dead: "leader_dead_01" },
        perks: ["gotw", "windwalk"],
    },
     woods_king_spring: {
        type: "role",
        announce: false,
        killFeed: { dead: true, color: "#ff00e1" },
        sound: { dead: "leader_dead_01" },
        perks: ["gotw", "windwalk"],
    },
    kill_leader: {
        type: "role",
        announce: false,
        killFeed: { assign: true, dead: true, color: "#ff8400" },
        sound: {
            assign: "leader_assigned_01",
            dead: "leader_dead_01",
        },
    },
    the_hunted: {
        type: "role",
        announce: true,
        killFeed: { assign: true, dead: true, color: "#ff8400" },
        sound: {
            assign: "leader_assigned_01",
            dead: "leader_dead_01",
        },
        mapIndicator: {
            sprite: "player-the-hunted.img",
            tint: 0xff8400,
            pulse: true,
            pulseTint: 0xff8400,
        },
        perks: ["hunted"],
    },
    healer: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitMedic",
            inventory: {
                healthkit: 1,
            },
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: ["field_medic", "combat_stims"],
        visorImg: {
            baseSprite: "player-visor-healer.img",
            spriteScale: 0.3,
        },
        guiImg: "img/gui/role-healer.svg",
        color: 0xaf00af,
    },
    tank: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitTank",
            chest: "chest01",
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: ["steelskin", "endless_ammo"],
        visorImg: {
            baseSprite: "player-visor-tank.img",
            spriteScale: 0.3,
        },
        guiImg: "img/gui/role-tank.svg",
        color: 0xd38600,
    },
    sniper: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitSniper",
            inventory: {
                "2xscope": 1,
            },
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: ["chambered", "takedown"],
        visorImg: {
            baseSprite: "player-visor-sniper.img",
            spriteScale: 0.3,
        },
        guiImg: "img/gui/role-sniper.svg",
        color: 0x77e8,
    },
    scout: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitScout",
            inventory: {
                soda: 1,
            },
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: ["small_arms", "tree_climbing"],
        visorImg: {
            baseSprite: "player-visor-scout.img",
            spriteScale: 0.3,
        },
        guiImg: "img/gui/role-scout.svg",
        color: 0x66a000,
    },
    demo: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitDemo",
            backpack: "backpack01",
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: ["amped_explosives", "flak_jacket"],
        visorImg: {
            baseSprite: "player-visor-demo.img",
            spriteScale: 0.3,
        },
        guiImg: "img/gui/role-demo.svg",
        color: 0x670300,
    },
    assault: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitAssault",
            inventory: {
                bandage: 5,
            },
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: ["firepower", "bonus_assault"],
        visorImg: {
            baseSprite: "player-visor-assault.img",
            spriteScale: 0.3,
        },
        guiImg: "img/gui/role-assault.svg",
        color: 0xffec17,
    },
    classless: {
        type: "role",
        defaultItems: createDefaultItems({
            outfit: "outfitClassless",
            helmet: "helmet04_classless",
            inventory: {},
        }),
        announce: false,
        sound: { assign: "spawn_01" },
        perks: [],
        visorImg: {
            baseSprite: "player-visor-classless.img",
            spriteScale: 0.3,
        },
    },
    sergeant: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "lt_assigned_01" },
        perks: ["scavenger", "defender"],
        defaultItems: createDefaultItems({
            weapons: [
                { type: "", ammo: 0 },
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: { type: "vss", ammo: 20, fillInv: true },
                            [FactionTeam.Blue]: { type: "scar", ammo: 20, fillInv: true },
                            [FactionTeam.Green]: { type: "vss", ammo: 20, fillInv: true },
                            [FactionTeam.Orange]: { type: "vss", ammo: 20, fillInv: true },
                        },
                        teamcolor,
                    ),
                { type: "woodaxe", ammo: 0 },
                { type: "", ammo: 0 },
            ],
            backpack: "backpack03",
            helmet: "helmet03_sergeant",
            chest: "chest03",
            inventory: {
                "4xscope": 1,
                bandage: 10,
                healthkit: 1,
                soda: 2,
            },
        }),
    },
    last_man_hyperpowered: {
        type: "role",
        announce: true,
        killFeed: { assign: true },
        sound: { assign: "last_man_assigned_01" },
        mapIcon: {
            alive: "player-last-man.img",
        },
        perks: [
            "hyperpowered",
            "bloodlust",
            "leadskin",
            "lifeline",
            "splinter",
            () => //healing/speed perks
                util.weightedRandom([
                    { type: "windwalk", weight: 2 },
                    { type: "field_medic", weight: 1 },
                    { type: "combat_stims", weight: 1 },
                ]).type,
            () => //bullet perks
                util.weightedRandom([
                    { type: "ricochet", weight: 1 },
                    { type: "explosive", weight: 1 },
                    //{ type: "endless_ammo", weight: 1}
                ]).type,
        ],
        defaultItems: createDefaultItems({
            weapons: [
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: util.weightedRandom([
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 1 },
                                { type: "saiga", ammo: 5, fillInv: true, weight: 4 },
                                { type: "qbb97", ammo: 75, fillInv: true, weight: 5 },
                            ]),
                            [FactionTeam.Blue]: util.weightedRandom([
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 1 },
                                { type: "saiga", ammo: 5, fillInv: true, weight: 4 },
                                { type: "qbb97", ammo: 75, fillInv: true, weight: 5 },
                            ]),
                            [FactionTeam.Green]: util.weightedRandom([
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 1 },
                                { type: "saiga", ammo: 5, fillInv: true, weight: 4 },
                                { type: "qbb97", ammo: 75, fillInv: true, weight: 5 },
                            ]),
                            [FactionTeam.Orange]: util.weightedRandom([
                                { type: "scarssr", ammo: 10, fillInv: true, weight: 1 },
                                { type: "saiga", ammo: 5, fillInv: true, weight: 4 },
                                { type: "qbb97", ammo: 75, fillInv: true, weight: 5 },
                            ]),
                        },
                        teamcolor,
                    ),
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: util.weightedRandom([
                                { type: "m250", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp_sp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                            [FactionTeam.Blue]: util.weightedRandom([
                                { type: "m250", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp_sp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                            [FactionTeam.Green]: util.weightedRandom([
                                { type: "m250", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp_sp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                            [FactionTeam.Orange]: util.weightedRandom([
                                { type: "m250", ammo: 100, fillInv: true, weight: 1 },
                                { type: "pkp_sp", ammo: 200, fillInv: true, weight: 1 },
                            ]),
                        },
                        teamcolor,
                    ),
                (teamcolor: FactionTeam) =>
                    getTeamWeapon(
                        {
                            [FactionTeam.Red]: util.weightedRandom([
                                { type: "katana_vengance_red", ammo: 0, weight: 1 },
                                { type: "bonesaw_hyperpowered_red", ammo: 0, weight: 1 },
                            ]),
                            [FactionTeam.Blue]: util.weightedRandom([
                                { type: "katana_vengance_blue", ammo: 0, weight: 1 },
                                { type: "bonesaw_hyperpowered_blue", ammo: 0, weight: 1 },
                            ]),
                            [FactionTeam.Green]: util.weightedRandom([
                                { type: "katana_vengance_blue", ammo: 0, weight: 1 },
                                { type: "bonesaw_hyperpowered_blue", ammo: 0, weight: 1 },
                            ]),
                            [FactionTeam.Orange]: util.weightedRandom([
                                { type: "katana_vengance_blue", ammo: 0, weight: 1 },
                                { type: "bonesaw_hyperpowered_blue", ammo: 0, weight: 1 },
                            ]),
                        },
                        teamcolor,
                    ),
                { type: "mirv", ammo: 8 },
            ],
            backpack: "backpack04",
            helmet: (teamcolor: FactionTeam) =>
                getTeamHelmet(
                    {
                        [FactionTeam.Red]: "helmet05_last_man_hyperpowered_red",
                        [FactionTeam.Blue]: "helmet05_last_man_hyperpowered_blue",
                        [FactionTeam.Green]: "helmet05_last_man_hyperpowered_red",
                        [FactionTeam.Orange]: "helmet05_last_man_hyperpowered_red",
                    },
                    teamcolor,
                ),
            chest: "chest05",
            outfit: (teamcolor: FactionTeam) =>
                ({
                    [FactionTeam.Red]: "outfitRedHyperpowered",
                    [FactionTeam.Blue]: "outfitBlueHyperpowered",
                    [FactionTeam.Green]: "outfitRedHyperpowered",
                    [FactionTeam.Orange]: "outfitRedHyperpowered",
                })[teamcolor],
            noDropOutfit: false,
            inventory: {
                mirv: 10,
                strobe: 3,
                frag: 15,
                "8xscope": 1,
                bandage: 10,
                healthkit: 1,
                soda: 2,
                painkiller: 1,
            },
        }),
    },
};
