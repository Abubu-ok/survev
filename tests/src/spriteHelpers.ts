import { Atlases } from "../../client/atlas-builder/atlasDefs.ts";
import { type MapDef, type MapDefKey, MapDefs } from "../../shared/defs/mapDefs.ts";
import { MapObjectDefs } from "../../shared/defs/register.ts";

export function getAllAtlasSprites(map: MapDefKey) {
    const def = MapDefs[map];
    const sprites = new Set();

    for (const atlas of def.assets.atlases) {
        const atlasDef = Atlases[atlas];
        for (const image of atlasDef.images) {
            const key = `${image.split("/").at(-1)!.split(".").at(-2)}.img`;
            sprites.add(key);
        }
    }
    return sprites;
}

function getObstacleSprites(type: string, sprites: Set<string>) {
    const def = MapObjectDefs.typeToDef(type, "obstacle");

    if (def.img.sprite) {
        sprites.add(def.img.sprite);
    }
    if (def.img.residue) {
        sprites.add(def.img.residue);
    }

    if (def.door?.casingImg) {
        sprites.add(def.door.casingImg.sprite);
    }

    if (def.button?.useImg) {
        sprites.add(def.button.useImg);
    }
    if (def.button?.offImg) {
        sprites.add(def.button.offImg);
    }

    if (def.destroyType) {
        getObjSprites(def.destroyType, sprites);
    }
}

function getBuildingSprites(type: string, sprites: Set<string>) {
    const def = MapObjectDefs.typeToDef(type, "building");

    for (const sprite of def.ceiling.imgs) {
        sprites.add(sprite.sprite);
    }
    for (const sprite of def.floor.imgs) {
        sprites.add(sprite.sprite);
    }
    if (def.ceiling.destroy?.residue) {
        sprites.add(def.ceiling.destroy.residue);
    }
    for (const obj of def.mapObjects) {
        if (obj.type) {
            const types = [];
            if (typeof obj.type === "string") {
                types.push(obj.type);
            } else if (typeof obj.type === "object") {
                types.push(...Object.keys(obj.type));
            }
            for (const t of types) {
                getObjSprites(t, sprites);
            }
        }
    }
}

function getStructureSprites(type: string, sprites: Set<string>) {
    const def = MapObjectDefs.typeToDef(type, "structure");

    for (const layer of def.layers) {
        getBuildingSprites(layer.type, sprites);
    }
}

function getObjSprites(type: string, sprites: Set<string>) {
    if (!type) return;
    const def = MapObjectDefs.typeToDefSafe(type);
    if (!def) return;

    switch (def.type) {
        case "obstacle":
            getObstacleSprites(type, sprites);
            break;
        case "building":
            getBuildingSprites(type, sprites);
            break;
        case "structure":
            getStructureSprites(type, sprites);
            break;
        case "decal":
            sprites.add(def.img.sprite);
            break;
    }
}

export function getAllMapSprites(map: MapDefKey) {
    const def = MapDefs[map];
    const sprites = new Set<string>();

    for (const c of def.gameConfig.planes.crates) {
        getObjSprites(c.name, sprites);
    }
    const mapGen = def.mapGen;

    if (mapGen.bridgeTypes.medium) {
        getObjSprites(mapGen.bridgeTypes.medium, sprites);
    }
    if (mapGen.bridgeTypes.large) {
        getObjSprites(mapGen.bridgeTypes.large, sprites);
    }
    if (mapGen.bridgeTypes.xlarge) {
        getObjSprites(mapGen.bridgeTypes.xlarge, sprites);
    }

    for (const type of mapGen.customSpawnRules.placeSpawns) {
        getObjSprites(type, sprites);
    }

    for (const type in mapGen.densitySpawns[0]) {
        getObjSprites(type, sprites);
    }
    for (const type in mapGen.fixedSpawns[0]) {
        getObjSprites(type, sprites);
    }

    for (const spawn of mapGen.randomSpawns) {
        for (const type of spawn.spawns) {
            getObjSprites(type, sprites);
        }
    }

    for (const [, replacement] of Object.entries(mapGen.spawnReplacements[0])) {
        getObjSprites(replacement, sprites);
    }

    const biome = def.biome;
    if (biome.airdrop) {
        sprites.add(biome.airdrop.planeImg);
        sprites.add(biome.airdrop.airdropImg);
    }

    sprites.delete("");
    sprites.delete("none");

    return sprites;
}

/**
 * Every map object `map` can spawn (with its spawn replacements applied), following buildings, structures and
 * what obstacles turn into when destroyed.
 */
export function getAllMapObjectTypes(map: MapDefKey) {
    const def = MapDefs[map];
    const mapGen = def.mapGen;
    const replace = mapGen.spawnReplacements[0] as Record<string, string>;
    const found = new Set<string>();

    const visit = (type: string) => {
        type = replace[type] ?? type;
        if (!type || found.has(type)) return;
        const obj = MapObjectDefs.typeToDefSafe(type);
        if (!obj) return;
        found.add(type);
        if (obj.type === "building") {
            for (const o of obj.mapObjects) {
                if (typeof o.type === "string") visit(o.type);
                else if (o.type) Object.keys(o.type).forEach(visit);
            }
        } else if (obj.type === "structure") {
            for (const layer of obj.layers) visit(layer.type);
        } else if (obj.type === "obstacle" && obj.destroyType) {
            visit(obj.destroyType);
        }
    };

    def.gameConfig.planes.crates.forEach((c) => visit(c.name));
    def.gameConfig.unlocks?.timings.forEach((u) => visit(u.type));
    const { medium, large, xlarge } = mapGen.bridgeTypes;
    [medium, large, xlarge].forEach((t) => t && visit(t));
    mapGen.customSpawnRules.placeSpawns.forEach(visit);
    mapGen.customSpawnRules.locationSpawns.forEach((s) => visit(s.type));
    Object.keys(mapGen.densitySpawns[0]).forEach(visit);
    Object.keys(mapGen.fixedSpawns[0]).forEach(visit);
    mapGen.randomSpawns.forEach((s) => s.spawns.forEach(visit));
    mapGen.map.rivers.lakes.forEach((l) => l.centerObj && visit(l.centerObj));
    return found;
}
