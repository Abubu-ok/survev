import { GameConfig } from "../../shared/gameConfig.ts";
import loadout from "../../shared/utils/loadout.ts";
import { util } from "../../shared/utils/util.ts";
import { v2 } from "../../shared/utils/v2.ts";

import type { MapDefKey } from "../../shared/defs/mapDefs.ts";
import type { Locale } from "./ui/localization.ts";

type AimStyle = "locked" | "anywhere";

export const debugToolsConfig = {
    enabled: false,

    zoomEnabled: false,
    zoom: GameConfig.scopeZoomRadius.desktop["1xscope"],

    speedEnabled: false,
    speed: GameConfig.player.moveSpeed,

    gameSpeedEnabled: false,
    gameSpeed: 1,

    mapSeed: 0,

    loot: "",
    role: "",

    noClip: false,
    godMode: false,
    teleportToPings: false,
    moveObjs: false,
    preventGameStart: false,
    infiniteMagazine: false,
    autoFillStrobe: false,
    strikeDelay: 3,

    lakeCurrentEnabled: true,
    lakeCurrentSpeed: 80,
    lakeCurrentTangential: 1.0,
    lakeCurrentInward: 1.0,

    reviveDurationPlayer: 8,
    reviveDurationBot: 8,
    damageReduction: 0,
};

export const debugRendererConfig = {
    enabled: false,
    players: false,
    obstacles: false,
    loot: false,
    explosions: false,
    rivers: false,
    buildings: {
        buildingBounds: false,
        obstacleBounds: false,
        bridge: false,
        waterEdge: false,
        ceiling: false,
        floors: false,
        minimap: false,
        goreRegion: false,
    },
    structures: {
        buildingBounds: false,
        obstacleBounds: false,
        bridge: false,
        waterEdge: false,
        stairs: false,
        layerMasks: false,
    },
};

export const debugHUDConfig = {
    enabled: false,
    position: false,
    objectPools: false,
    fps: {
        show: false,
        showGraph: false,
    },
    ping: {
        show: false,
        showGraph: false,
    },
    netIn: {
        show: false,
        showGraph: false,
    },
    updateInterval: {
        show: false,
        showGraph: false,
    },
};

export type DebugRendererOpts = typeof debugRendererConfig;

export const BuildingEditorConfig = {
    zoom: 1,
    pos: v2.create(0, 0),
    layer: 0,
    object: "house_red_01",
    ori: 0,
    map: "main" as MapDefKey,
    hideCeilings: false,
    showGrid: true,
};

const defaultConfig = {
    anonPlayerNames: false,
    /** PC setting: automatically pick up loot and open nearby doors */
    autoLoot: true,
    /** PC setting: hold Fire to keep firing semi-auto guns */
    autoFire: true,
    /** the dev editor panel (Toggle Editor keybind, default L) in bot matches */
    editorInBotMatches: false,
    /** when opening the editor in bot matches, auto-set health/boost to 100 (but still take damage) */
    editorAutoFillStats: true,
    highResTex: true,
    interpolation: true,
    localRotation: false,
    muteAudio: false,
    screenShake: true,

    masterVolume: 1,
    musicVolume: 1,
    soundVolume: 1,
    /** Detailed volume controls (multiplied with master/sound/music) */
    volumeGunSelf: 1,
    volumeGunOthers: 1,
    volumeHits: 1,
    volumeEnvironment: 1,
    volumeUI: 1,
    volumeAmbient: 1,

    touchMoveStyle: "anywhere" as AimStyle,
    touchAimStyle: "anywhere" as AimStyle,
    touchAimLine: true,

    binds: "",
    clientTheme: "main" as MapDefKey,
    cachedBgImg: "img/splashes/main.webp",
    language: "en" as Locale,
    playerName: "",
    profile: null as { slug: string } | null,
    region: "na",
    regionSelected: false,
    sessionCookie: "" as string | null,

    gameModeIdx: 2,
    teamAutoFill: true,

    // "Play vs Bots" menu
    botModeIdx: 0,
    /** (old sliders, only read once to fill in botLevelCounts) 0 = default for the mode */
    botCount: 0,
    botLevel: 5,
    /** how many bots of each level, 1 to 10 (all empty = the mode's default number, mixed levels) */
    botLevelCounts: [] as number[],
    /** bots with names (and levels) the player picked; level 0 = one of the levels from the boxes */
    customBots: [] as Array<{ name: string; level: number; team?: number }>,
    customBotsOn: true,

    /** starting items for the real player in bot matches (granted after game start, not modifying default loadout) */
    botLoadoutPlayer: [] as Array<{ type: string; slot?: number; ammo?: number; count?: number }>,
    /** starting items for every bot in bot matches (granted after game start, not modifying default loadout) */
    botLoadoutBot: [] as Array<{ type: string; slot?: number; ammo?: number; count?: number }>,

    /** stronger promoted roles (for the bots too in offline matches) */
    buffedRoles: false,
    paramedicRole: false,

    loadout: loadout.defaultLoadout(),
    perkModeRole: "",

    prerollGamesPlayed: 0,
    lastNewsTimestamp: 0,
    totalGamesPlayed: 0,
    promptAppRate: true,

    version: 1,

    // also used by the editor in bot matches, so it's kept in live builds
    debugTools: debugToolsConfig,
    /* STRIP_FROM_PROD_CLIENT:START */
    debugRenderer: debugRendererConfig,
    /* STRIP_FROM_PROD_CLIENT:END */

    debugHUD: debugHUDConfig,
    buildingEditor: BuildingEditorConfig,
};

export type ConfigType = typeof defaultConfig;
export type ConfigKey = keyof ConfigType;

export class ConfigManager {
    loaded = false;
    localStorageAvailable = true;

    config = {} as ConfigType;

    onModifiedListeners: Array<(key?: ConfigKey) => void> = [];

    load(cb?: () => void) {
        const onLoaded = (configStr: string) => {
            let data = {};
            try {
                data = JSON.parse(configStr);
            } catch (e) {
                console.warn("Failed to load config.");
            }

            this.config = util.mergeDeep<ConfigType>({}, defaultConfig, data);

            this.checkUpgradeConfig();
            this.onModified();

            this.loaded = true;
            cb?.();
        };

        let storedConfig = "{}";
        try {
            storedConfig = localStorage.getItem("surviv_config") || "{}";
        } catch (_e) {
            this.localStorageAvailable = false;
        }

        onLoaded(storedConfig);
    }

    store() {
        const strData = JSON.stringify(this.config);
        if (this.localStorageAvailable) {
            // In browsers like Safari, localStorage setItem is disabled in private browsing mode.
            // This try / catch addresses such a situation.
            try {
                localStorage.setItem("surviv_config", strData);
            } catch (_e) {
                console.warn("Failed writing config. Options will not be persistent.");
            }
        }
    }

    set<T extends ConfigKey>(key: T, value: ConfigType[T]) {
        if (!key) return;

        this.config[key] = value;

        this.store();
        this.onModified(key);
    }

    get<T extends ConfigKey>(key: T): ConfigType[T] | undefined {
        if (!key) return undefined;

        return this.config[key];
    }

    addModifiedListener(e: (key?: ConfigKey) => void) {
        this.onModifiedListeners.push(e);
    }

    onModified(key?: ConfigKey) {
        for (let i = 0; i < this.onModifiedListeners.length; i++) {
            this.onModifiedListeners[i](key);
        }
    }

    checkUpgradeConfig() {
        // validation logic
        this.config.loadout = loadout.validate(this.config.loadout);

        // seem not to be implemeted yet
        // this.get("version");
        // // @TODO: Put upgrade code here
        // this.set("version", 1);
    }
}
