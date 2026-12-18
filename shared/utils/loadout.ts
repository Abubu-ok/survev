import { z } from "zod";

import type { CrosshairDef } from "../defs/gameObjects/crosshairDefs.ts";
import type { EmoteDef } from "../defs/gameObjects/emoteDefs.ts";
import type { HealEffectDef } from "../defs/gameObjects/healEffectDefs.ts";
import type { MeleeDef } from "../defs/gameObjects/meleeDefs.ts";
import type { OutfitDef } from "../defs/gameObjects/outfitDefs.ts";
import { PassDefs } from "../defs/gameObjects/passDefs.ts";
import { UnlockDefs } from "../defs/gameObjects/unlockDefs.ts";
import { GameObjectDefs } from "../defs/register.ts";
import { GameConfig } from "../gameConfig.ts";
import type { loadoutSchema } from "../types/api.ts";
import { deepEqual } from "./deepEqual.js";

const CUSTOMIZABLE_TYPES = new Set(["outfit", "melee", "emote", "heal_effect", "boost_effect", "crosshair"]);
/** Kept out of loadouts because they change how the game plays, not just how you look. */
const NOT_CUSTOMIZABLE = new Set(["outfitGhillie"]);
let customizable: Set<string> | undefined;

/**
 * Every cosmetic a player may put in their loadout: anything with a rarity, every unlock and pass
 * reward, and every other outfit. Everyone has all of these (no account or unlocking needed).
 * Left out: melees only found as loot in game, prop costumes (barrel, bush, ...), the ghillie suit
 * (it hides you in bushes and grass), and the outfits handed out by roles (leader outfits, the role
 * "Basic Outfit"s).
 */
export function customizableItems(): Set<string> {
    if (customizable) return customizable;
    const fromUnlocks = new Set([
        ...Object.values(UnlockDefs).flatMap((u) => u.unlocks),
        ...Object.values(PassDefs).flatMap((p) => p.items.map((i) => i.item)),
    ]);
    customizable = new Set(
        GameObjectDefs.getAllTypes().filter((type) => {
            const def = GameObjectDefs.typeToDefSafe(type) as
                | { type: string; rarity?: number; noDrop?: boolean; obstacleType?: string }
                | undefined;
            if (!def || !CUSTOMIZABLE_TYPES.has(def.type)) return false;
            if (def.type === "outfit" && (def.obstacleType || NOT_CUSTOMIZABLE.has(type))) return false;
            if (def.rarity !== undefined || fromUnlocks.has(type)) return true;
            return def.type === "outfit" && !def.noDrop;
        }),
    );
    return customizable;
}

export type Item = {
    type: string;
    timeAcquired: number;
    source: string;
    status: ItemStatus;
};

export type Loadout = z.infer<typeof loadoutSchema>;
export type Crosshair = Loadout["crosshair"];

export enum ItemStatus {
    New,
    Confirmed,
    Ackd,
}

export type LoadoutItemDef = OutfitDef | MeleeDef | EmoteDef | HealEffectDef | CrosshairDef;

export const loadout = {
    ItemStatus,
    validate: (userLoadout: Loadout): Loadout => {
        const getGameType = (type: string, gameType: string, defaultValue: string) => {
            const def = GameObjectDefs.typeToDefSafe(gameType);
            // anything no longer allowed (a loot melee, a prop costume, ...) falls back to the default,
            // which also clears it out of loadouts saved before it was taken out
            if (def && def.type == type && customizableItems().has(gameType)) {
                return gameType;
            }
            return defaultValue;
        };
        const getFloat = (flt: string, defaultValue: number) => {
            const val = parseFloat(flt);
            if (Number.isNaN(val)) {
                return defaultValue;
            }
            return val;
        };
        const mergedLoadout = {
            crosshair: {
                type: "",
                color: 0xffffff,
                size: 1,
                stroke: 0,
            },
            emotes: [],
            ...userLoadout as Partial<Loadout>,
        } as Loadout;
        const validatedLoadout: Loadout = {
            outfit: getGameType("outfit", mergedLoadout.outfit, "outfitBase"),
            melee: getGameType("melee", mergedLoadout.melee, "fists"),
            heal: getGameType("heal_effect", mergedLoadout.heal, "heal_basic"),
            boost: getGameType("boost_effect", mergedLoadout.boost, "boost_basic"),
            player_icon: getGameType("emote", mergedLoadout.player_icon, ""),
            crosshair: {
                type: getGameType(
                    "crosshair",
                    mergedLoadout.crosshair.type,
                    "crosshair_default",
                ),
                color: parseInt(mergedLoadout.crosshair.color as unknown as string)
                    || 0xffffff,
                size: getFloat(mergedLoadout.crosshair.size, 1).toFixed(2),
                stroke: getFloat(mergedLoadout.crosshair.stroke, 0).toFixed(2),
            },
            emotes: [] as string[],
        };

        const defaultEmotes = GameConfig.defaultEmoteLoadout.slice();
        for (let i = 0; i < GameConfig.EmoteSlot.Count; i++) {
            const inputEmote = i < mergedLoadout.emotes.length ? mergedLoadout.emotes[i] : "";
            validatedLoadout.emotes.push(
                getGameType("emote", inputEmote, defaultEmotes[i]),
            );
        }
        return validatedLoadout;
    },
    validateWithAvailableItems: (userLoadout: Loadout, userItems: { type: string }[]): Loadout => {
        const unlockedItems = new Set([
            ...(userItems?.map((item) => item.type) || []),
            ...UnlockDefs.unlock_default.unlocks,
            ...customizableItems(),
        ]);
        const checkTypeExists = (type: string) => {
            if (type && unlockedItems.has(type)) {
                return type;
            }
            return "";
        };
        const newLoadout = {
            crosshair: {
                type: "",
                color: 0xffffff,
                size: 1,
                stroke: 0,
            },
            emotes: [],
            ...userLoadout as Partial<Loadout>,
        } as Loadout;
        const itemsToCheck = ["outfit", "melee", "heal", "boost", "player_icon"] as const;

        itemsToCheck.forEach((item) => {
            newLoadout[item] = checkTypeExists(newLoadout[item]);
        });

        newLoadout.crosshair.type = checkTypeExists(newLoadout.crosshair.type);

        newLoadout.emotes = newLoadout.emotes.map((emote) => checkTypeExists(emote));

        return loadout.validate(newLoadout);
    },
    defaultLoadout: () => loadout.validate({} as Loadout),
    modified: (a: Loadout, b: Loadout) => !deepEqual(a, b),
    getUserAvailableItems: (heroItems: Item[]) => {
        const items: typeof heroItems = [];
        // Add default items
        const unlockDefaultDef = GameObjectDefs.typeToDef("unlock_default", "unlock");
        for (let i = 0; i < unlockDefaultDef.unlocks.length; i++) {
            const unlock = unlockDefaultDef.unlocks[i];
            items.push({
                type: unlock,
                source: "unlock_default",
                timeAcquired: 0,
                status: loadout.ItemStatus.Ackd,
            });
        }
        for (let i = 0; i < heroItems.length; i++) {
            items.push(heroItems[i]);
        }
        // everything else is open to everyone too
        const have = new Set(items.map((x) => x.type));
        for (const type of customizableItems()) {
            if (have.has(type)) continue;
            items.push({
                type,
                source: "unlock_default",
                timeAcquired: 0,
                status: loadout.ItemStatus.Ackd,
            });
        }
        return items;
    },
};
export default loadout;
