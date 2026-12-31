import type { AtlasDef } from "../atlasDefs.ts";
import { BuildingSprites } from "./buildings.ts";

export const MultiFactionAtlas: AtlasDef = {
    images: [
        "map/map-airdrop-03.svg",
        "map/map-airdrop-04.svg",
        "map/map-airdrop-06.svg",
        "map/map-airdrop-07.svg",
        "map/map-building-bridge-xlg-floor.svg",

        ...BuildingSprites.greenhouse,
        ...BuildingSprites.workshop,
        ...BuildingSprites.faction_base,
        ...BuildingSprites.pillbox,
        ...BuildingSprites.barracks,

        ...BuildingSprites.bunker_chrys,
        ...BuildingSprites.bunker_hatchet,
        ...BuildingSprites.bunker_fortress,
        ...BuildingSprites.bunker_hydra,
        ...BuildingSprites.bunker_core,

        "map/map-chest-03f.svg",

        ...BuildingSprites.warehouse_complex,
        // 50v50 main bridge only
        "map/map-complex-warehouse-floor-04.svg",

        "map/map-crate-02f.svg",
        "map/map-crate-19.svg",
        "map/map-crate-22.svg",
        "map/map-crate-23.svg",
        "map/map-crate-02fx.svg",
        "map/map-crate-19x.svg",
        "map/map-crate-22x.svg",
        "map/map-crate-23x.svg",

        "map/map-crate-12.svg",
        "map/map-crate-13.svg",
        "map/map-crate-24.svg",
        "map/map-crate-12mf.svg",
        "map/map-crate-13mf.svg",

        "map/map-deposit-box-04.svg",
        "map/map-deposit-box-05.svg",

        "map/map-statue-01.svg",
        "map/map-statue-top-01.svg",
        "map/map-statue-top-02.svg",
        "map/map-statue-top-03.svg",
        "map/map-statue-top-04.svg", 
        "map/map-statue-top-05.svg",
        "map/map-statue-top-06.svg",
        "map/map-statue-top-07.svg",
        "map/map-statue-top-08.svg",
        "map/map-statue-res-01.svg",

        "map/map-bush-01f.svg",
        "map/map-tree-02.svg",
        "map/map-tree-07.svg",
        "map/map-tree-08.svg",
        "map/map-tree-08f.svg",

        "map/map-stone-03f.svg",
        "map/map-stone-res-02f.svg",

        "map/map-web-01.svg",
        "map/map-safe-01.svg",
        "map/map-light-01.svg",
        "map/map-sink-01.svg",
        "map/map-sink-res-01.svg",

        "map/map-woodpile-02.svg",
        "map/map-woodpile-03.svg",
        "map/map-woodpile-res-02.svg",
        "map/map-woodpile-res-03.svg",

        "map/map-chute-02.svg",
        "map/map-crate-res-03f.svg",
    ],
};
