import type { Atlas } from "../../shared/defs/mapDefs.ts";
import { BeachAtlas } from "./defs/beach.ts";
import { BuildingSprites } from "./defs/buildings.ts";
import { CobaltAtlas } from "./defs/cobalt.ts";
import { DesertAtlas } from "./defs/desert.ts";
import { FactionAtlas } from "./defs/faction.ts";
import { FactionSnowAtlas } from "./defs/factionSnow.ts";
import { MultiFactionAtlas } from "./defs/multiFaction.ts";
import { HalloweenAtlas } from "./defs/halloween.ts";
import { LoadoutAtlas } from "./defs/loadout.ts";
import { MainAtlas } from "./defs/main.ts";
import { PotatoAtlas } from "./defs/potato.ts";
import { SavannahAtlas } from "./defs/savannah.ts";
import { SharedAtlas } from "./defs/shared.ts";
import { SnowAtlas } from "./defs/snow.ts";
import { TurkeyAtlas } from "./defs/turkey.ts";
import { WoodsAtlas } from "./defs/woods.ts";
import { JungleAtlas } from "./defs/jungle.ts";

export interface AtlasDef {
    images: string[];
}

/** `atlas` without the sprites `loadedWith` already has, for maps that load both. */
function without(atlas: AtlasDef, loadedWith: AtlasDef): AtlasDef {
    const have = new Set(loadedWith.images);
    return { images: atlas.images.filter((img) => !have.has(img)) };
}

/** Every sprite of the given atlases, once each. */
function combine(...atlases: AtlasDef[]): AtlasDef {
    return { images: [...new Set(atlases.flatMap((a) => a.images))] };
}

export const Atlases: Record<Atlas, AtlasDef> = {
    loadout: LoadoutAtlas,
    shared: SharedAtlas,
    main: MainAtlas,
    desert: DesertAtlas,
    faction: FactionAtlas,
    // Supernova's winter 50v50 loads faction + snow + its own
    factionSnow: without(FactionSnowAtlas, combine(FactionAtlas, SnowAtlas, SharedAtlas, LoadoutAtlas)),
    snow_no_faction: without(SnowAtlas, FactionAtlas),
    multifaction: MultiFactionAtlas,
    // 25v25v25v25 spring loads main + multifaction, the snow one multifaction + snow
    multifaction_no_main: without(MultiFactionAtlas, MainAtlas),
    snow_no_multifaction: without(SnowAtlas, MultiFactionAtlas),
    turkey_no_multifaction: without(TurkeyAtlas, MultiFactionAtlas),
    savannah_no_multifaction: without(SavannahAtlas, MultiFactionAtlas),
    // Supernova's cobalt 50v50: cobalt's buildings plus main's and savannah's, and the cloud bunker
    cobalt_faction: without(
        combine(MainAtlas, CobaltAtlas, SavannahAtlas, { images: BuildingSprites.bunker_cloud }),
        combine(FactionAtlas, SharedAtlas, LoadoutAtlas),
    ),
    halloween: HalloweenAtlas,
    potato: PotatoAtlas,
    snow: SnowAtlas,
    woods: WoodsAtlas,
    cobalt: CobaltAtlas,
    savannah: SavannahAtlas,
    turkey: TurkeyAtlas,
    beach: BeachAtlas,
    jungle: JungleAtlas,
};
export type AtlasRes = "high" | "low";

export const AtlasResolutions: Record<AtlasRes, number> = {
    high: 1,
    low: 0.5,
};

// sprites that are scaled inside the sheets
export const scaledSprites: Record<string, number> = {
    // Smaller ceilings
    "map/map-building-house-ceiling.svg": 0.75,
    "map/map-building-hut-ceiling-01.svg": 0.75,
    "map/map-building-hut-ceiling-02.svg": 0.75,
    "map/map-building-hut-ceiling-03.svg": 0.75,
    "map/map-building-police-ceiling-01.svg": 0.75,
    "map/map-building-police-ceiling-02.svg": 0.75,
    "map/map-building-police-ceiling-03.svg": 0.75,
    "map/map-building-shack-ceiling-01.svg": 0.75,
    "map/map-building-shack-ceiling-02.svg": 0.75,
    "map/map-building-barn-ceiling-02.svg": 0.75,

    // Larger ceilings
    "map/map-building-barn-ceiling-01.svg": 0.5,
    "map/map-building-mansion-ceiling.svg": 0.5,
    "map/map-building-vault-ceiling.svg": 0.5,
    "map/map-building-warehouse-ceiling-01.svg": 0.5,
    "map/map-building-warehouse-ceiling-02.svg": 0.5,
    "map/map-building-warehouse-ceiling-03.svg": 0.5,
    "map/map-building-hanger-ceiling-01.svg": 0.5,
    "map/map-bunker-conch-chamber-ceiling-01.svg": 0.5,
    "map/map-bunker-conch-chamber-ceiling-02.svg": 0.5,
    "map/map-bunker-conch-compartment-ceiling-01.svg": 0.5,
    "map/map-bunker-egg-chamber-ceiling-01.svg": 0.5,
    "map/map-bunker-storm-chamber-ceiling-01.svg": 0.5,
    "map/map-bunker-hydra-ceiling-01.svg": 0.5,
    "map/map-bunker-hydra-chamber-ceiling-01.svg": 0.5,
    "map/map-bunker-hydra-chamber-ceiling-02.svg": 0.5,
    "map/map-bunker-hydra-chamber-ceiling-03.svg": 0.5,
    "map/map-bunker-hydra-compartment-ceiling-02.svg": 0.5,
    "map/map-bunker-hydra-compartment-ceiling-03.svg": 0.5,

    "map/map-bunker-harpsichord-chamber-ceiling-01.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-01a.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-02.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-03.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-04.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-05.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-06.svg": 0.5,
    "map/map-bunker-harpsichord-chamber-ceiling-07.svg": 0.5,
};
