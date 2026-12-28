import { type GameConfig, type MapId } from "../gameConfig.ts";
import type { DeepPartial } from "../utils/util.ts";
import type { Vec2 } from "../utils/v2.ts";
import type { RoleDef } from "./gameObjects/roleDefs.ts";
import type { SurfaceType } from "./mapObjectsTyping.ts";
import { Main } from "./maps/baseDefs.ts";
import { Beach } from "./maps/beachDefs.ts";
import { Birthday } from "./maps/birthdayDefs.ts";
import { Cobalt } from "./maps/cobaltDefs.ts";
import { Desert } from "./maps/desertDefs.ts";
import { Remnant } from "./maps/remnantDefs.ts";
import { Faction } from "./maps/factionDefs.ts";
import { FactionNight } from "./maps/factionNightDefs.ts";
import { FactionPotato } from "./maps/factionPotatoDefs.ts";
import { FactionMulti } from "./maps/factionMultiDefs.ts";
import { FactionMultiSpring } from "./maps/factionMultiSpringDefs.ts";
import { FactionMultiSnow } from "./maps/factionMultiSnowDefs.ts";
import { FactionMultiPotato } from "./maps/factionMultiPotatoDefs.ts"
import { FactionMultiSavannah } from "./maps/factionMultiSavannahDefs.ts"
import { FactionMultiTurkey } from "./maps/factionMultiTurkeyDefs.ts"
import { Halloween } from "./maps/halloweenDefs.ts";
import { MainSpring } from "./maps/mainSpringDefs.ts";
import { MainSummer } from "./maps/mainSummerDefs.ts";
import { Potato } from "./maps/potatoDefs.ts";
import { PotatoSpring } from "./maps/potatoSpringDefs.ts";
import { Savannah } from "./maps/savannahDefs.ts";
import { Snow } from "./maps/snowDefs.ts";
import { testFaction, testMultiFaction, testNormal } from "./maps/testDefs.ts";
import { Turkey } from "./maps/turkeyDefs.ts";
import { Jungle } from "./maps/jungleDefs.ts";
import { Woods } from "./maps/woodsDefs.ts";
import { WoodsSnow } from "./maps/woodsSnowDefs.ts";
import { WoodsSpring } from "./maps/woodsSpringDefs.ts";
import { WoodsSummer } from "./maps/woodsSummerDefs.ts";
import { FactionWoods } from "./maps/factionWoodsDefs.ts";
import { FactionWoodsSpring } from "./maps/factionWoodsSpringDefs.ts";
import { FactionCobalt } from "./maps/factionCobaltDefs.ts";
import { Blizzard } from "./maps/blizzardDefs.ts";
import { FactionSnow } from "./maps/factionSnowDefs.ts";

export type Atlas =
    | "loadout"
    | "shared"
    | "main"
    | "desert"
    | "faction"
    | "factionSnow"
    | "multifaction"
    | "multifaction_no_main"
    | "snow_no_multifaction"
    | "turkey_no_multifaction"
    | "savannah_no_multifaction"
    | "snow_no_faction"
    | "cobalt_faction"
    | "halloween"
    | "potato"
    | "snow"
    | "woods"
    | "cobalt"
    | "savannah"
    | "turkey"
    | "beach"
    | "jungle";

const _MapDefs = {
    main: Main,
    main_spring: MainSpring,
    main_summer: MainSummer,
    desert: Desert,
    remnant: Remnant,
    faction_multi_savannah: FactionMultiSavannah,
    faction: Faction,
    faction_snow: FactionSnow,
    blizzard: Blizzard,
    faction_cobalt: FactionCobalt,
    faction_woods: FactionWoods,
    faction_woods_spring: FactionWoodsSpring,
    faction_night: FactionNight,
    faction_potato: FactionPotato,
    faction_multi: FactionMulti,
    faction_multi_spring: FactionMultiSpring,
    faction_multi_snow: FactionMultiSnow,
    faction_multi_potato: FactionMultiPotato,
    faction_multi_turkey: FactionMultiTurkey,
    halloween: Halloween,
    potato: Potato,
    potato_spring: PotatoSpring,
    snow: Snow,
    woods: Woods,
    woods_snow: WoodsSnow,
    woods_spring: WoodsSpring,
    woods_summer: WoodsSummer,
    savannah: Savannah,
    cobalt: Cobalt,
    turkey: Turkey,
    birthday: Birthday,
    beach: Beach,
    jungle: Jungle,

    /* STRIP_FROM_PROD_CLIENT:START */
    test_normal: testNormal,
    test_faction: testFaction,
    test_multi_faction: testMultiFaction,
    /* STRIP_FROM_PROD_CLIENT:END */
} satisfies Record<string, MapDef>;

export type MapDefKey = keyof typeof _MapDefs;

export const MapDefs = _MapDefs as Record<MapDefKey, MapDef>;

export interface MapDef {
    mapId: MapId;
    desc: {
        name: string;
        icon: string;
        buttonCss: string;
        buttonText?: string;
        backgroundImg: string;
    };
    assets: {
        audio: Array<{
            name: string;
            channel: string;
        }>;
        atlases: Atlas[];
    };
    biome: {
        colors: {
            background: number;
            water: number;
            waterRipple: number;
            beach: number;
            riverbank: number;
            lakeWater?: number;
            lakeWaterRipple?: number;
            lakeRiverbank?: number;
            grass: number;
            underground: number;
            playerSubmerge: number;
            playerGhillie: number;
        };
        valueAdjust: number;
        sound: {
            riverShore: SurfaceType;
        };
        particles: {
            camera: string;
        };
        ambience: {
            music: string;
            wind: string;
            river: string;
            waves: string;
        };
        tracerColors: DeepPartial<typeof GameConfig["tracerColors"]>;
        airdrop: {
            planeImg: string;
            planeSound: string;
            airdropImg: string;
        };
    };
    gameMode: {
        maxPlayers: number;
        killLeaderEnabled: boolean;
        desertMode?: boolean;
        /**
         * Sets the gamemode to being a faction gamemode
         */
        factionMode?: boolean;
        /** Winter 50v50: winter golden airdrop */
        factionSnowMode?: boolean;
        /**
         * Sets the gamemode to being a multifaction gamemode
         */
        multiFactionMode?: boolean;
        /**
         * The number of factions
         */
        factions?: number;
        potatoMode?: boolean;
        woodsMode?: boolean;
        sniperMode?: boolean;
        jungleMode?: boolean;
        perkMode?: boolean;
        perkModeRoles?: string[];
        turkeyMode?: boolean;
        spookyKillSounds?: boolean;
        // multiplayer only: `delay` seconds after the first player joins, fill the lobby with bots up
        // to `fillTo` players (default: maxPlayers). `level` is 1-10 for every bot, or "balanced" for
        // a spread centred on level 5. The offline mode turns it off and adds its own bots
        botFill?: {
            delay: number;
            level: number | "balanced";
            fillTo?: number;
        };
        // per-mode gas tweaks; modes without this use the default gas exactly
        gas?: {
            centerPull?: number; // 0..1, how far each new safe zone is pulled toward the map center
            targetPull?: number; // same, but toward one of `targets`, picked at random each game
            targets?: string[]; // map objects the zone can close over (types starting with one of these)
            slowAfterClosures?: number; // number of closures before slowMult kicks in
            slowMult?: number; // multiplies the wait and move time of every later stage
        };
        hasHyperpoweredLastMan?: boolean;
    };
    gameConfig: {
        planes: {
            timings: Array<{
                circleIdx: number;
                wait: number;
                options: {
                    type: number;
                    numPlanes?: Array<{
                        count: number;
                        weight: number;
                    }>;
                    airstrikeZoneRad?: number;
                    wait?: number;
                    delay?: number;
                    airdropType?: string;
                };
            }>;
            crates: Array<{
                name: string;
                weight: number;
            }>;
            factionGoldAirdrop?: string;
        };
        roles?: {
            timings: Array<{
                role: string | (() => string);
                circleIdx: number;
                wait: number;
            }>;
            roleOverrides?: Record<string, Partial<RoleDef>>;
        };
        unlocks?: {
            timings: Array<{
                type: string; // can either be a building with the door(s) to unlock OR the door itself, no support for structures yet
                stagger: number; // only for buildings with multiple unlocks, will stagger the unlocks instead of doing them all at once
                circleIdx: number;
                wait: number;
            }>;
        };
        bagSizes: Partial<typeof GameConfig["bagSizes"]>;
        bleedDamage: number;
        bleedDamageMult: number;
        gasDamageScaleMult: number;
        /** multiplies everyone's base move speed (the Blizzard's 0.85), 1 when unset */
        playerSpeedMult?: number;
    };
    lootTable: Record<
        string,
        Array<{
            name: string;
            count: number;
            weight: number;
            preload?: boolean;
        }>
    >;
    mapGen: {
        map: {
            baseWidth: number;
            baseHeight: number;
            scale: {
                small: number;
                large: number;
            };
            extension: number;
            shoreInset: number;
            grassInset: number;
            rivers: {
                lakes: Array<{
                    odds: number;
                    innerRad: number;
                    outerRad: number;
                    /**
                     * The object in the center
                     */
                    centerObj?: string;
                    /**
                     * Disables bushes and rocks from spawning
                     */
                    noRiverObjs?: boolean;
                    riverMaskRad?: number;
                    spawnBound: {
                        pos: Vec2;
                        rad: number;
                    };
                }>;
                weights: Array<{
                    weight: number;
                    widths: number[];
                }>;
                smoothness: number;
                masks: Array<{
                    pos?: Vec2;
                    genOnShore?: boolean;
                    rad: number;
                }>;
                spawnCabins: boolean;
            };
        };
        places: Array<{
            name: string;
            pos: Vec2;
            dontSpawnObjects?: boolean;
        }>;
        bridgeTypes: {
            medium: string;
            large: string;
            xlarge: string;
        };
        customSpawnRules: {
            locationSpawns: Array<{
                type: string;
                pos: Vec2;
                rad: number;
                retryOnFailure: boolean;
            }>;
            placeSpawns: string[
            ];
        };
        densitySpawns: [Record<string, number>];
        fixedSpawns: [
            Record<string, number | { odds: number } | { small: number; large: number }>,
        ];
        randomSpawns: Array<{
            spawns: string[];
            choose: number;
        }>;
        spawnReplacements: [Record<string, string>];
        importantSpawns: string[];
    };
}
