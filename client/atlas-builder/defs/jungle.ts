import type { AtlasDef } from "../atlasDefs.ts";
import { BuildingSprites } from "./buildings.ts";

export const JungleAtlas: AtlasDef = {
    images: [
        ...BuildingSprites.large_hut,
        ...BuildingSprites.pillbox,
        ...BuildingSprites.barracks,
        ...BuildingSprites.hanger,
        ...BuildingSprites.bunker_harpsichord,
        ...BuildingSprites.bunker_crossing,

        "map/map-brush-01ju.svg",
        "map/map-brush-02ju.svg",
        "map/map-brush-03ju.svg",
        "map/map-brush-res-02sv.svg",
        "map/map-bush-01ju.svg",

        "map/map-stone-06.svg",
        "map/map-stone-res-01bju.svg",
        "map/map-stone-res-01b.svg", // (stone_01b residue)

        "map/map-tree-08ju.svg",
        "map/map-tree-08jub.svg",
        "map/map-tree-08juc.svg",
        "map/map-tree-08jud.svg",

        "map/map-crate-27.svg",
        "map/map-case-harpsichord-01.svg",
        "map/map-case-meteor-01.svg",
        "map/map-case-meteor-res-01.svg",

        "map/map-vat-06.svg",
        "map/map-vat-res-03.svg",

        "map/map-campfire-01.svg",
        "map/map-sink-01.svg",
        "map/map-sink-res-01.svg",

        "map/map-barrel-05.svg",
    ],
};
