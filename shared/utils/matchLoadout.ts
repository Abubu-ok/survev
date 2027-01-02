// Bot match loadouts: items the player and the bots are handed a little after the match starts
// (chosen in the "Loadouts" menu next to "Start Bot Match").

import { GameObjectDefs } from "../defs/register.ts";

/** The slots a loadout can fill, and the kind of item each takes. */
export const LoadoutSlots = {
    primary: "gun",
    secondary: "gun",
    melee: "melee",
    throwable: "throwable",
    helmet: "helmet",
    chest: "chest",
    backpack: "backpack",
    scope: "scope",
    perk: "perk",
    perk2: "perk",
    perk3: "perk",
    perk4: "perk",
    perk5: "perk",
    perk6: "perk",
    perk7: "perk",
    perk8: "perk",
} as const;

export type LoadoutSlot = keyof typeof LoadoutSlots;

/** the perk slots, in order ("perk" is the first, kept under its old name so saved loadouts still load) */
export const PerkSlots = ["perk", "perk2", "perk3", "perk4", "perk5", "perk6", "perk7", "perk8"] as const;

/** an item type for each slot, "" for none (that slot is left as it is) */
export type MatchLoadout = Record<LoadoutSlot, string>;

export interface MatchLoadouts {
    player: MatchLoadout;
    bots: MatchLoadout;
    /** the loadout's items don't drop when their owner dies */
    keepOnDeath: boolean;
}

/** seconds into the match (or after joining, for anyone joining later) before the loadout is handed out */
export const LOADOUT_DELAY = 10;

export function emptyLoadout(): MatchLoadout {
    const out = {} as MatchLoadout;
    for (const slot of Object.keys(LoadoutSlots) as LoadoutSlot[]) out[slot] = "";
    return out;
}

/** Whether `type` can go in `slot` (only real items: no event or role-only ones that can't be picked up). */
export function fitsSlot(slot: LoadoutSlot, type: string): boolean {
    const def = GameObjectDefs.typeToDefSafe(type);
    if (!def || def.type !== LoadoutSlots[slot] || !("lootImg" in def)) return false;
    return true;
}

/** Drops anything that doesn't fit its slot (an old or edited saved setting), so the server can trust it. */
export function cleanLoadout(raw: unknown): MatchLoadout {
    const out = emptyLoadout();
    if (!raw || typeof raw !== "object") return out;
    for (const slot of Object.keys(LoadoutSlots) as LoadoutSlot[]) {
        const type = (raw as Record<string, unknown>)[slot];
        if (typeof type === "string" && fitsSlot(slot, type)) out[slot] = type;
    }
    return out;
}

export function cleanLoadouts(raw: unknown): MatchLoadouts | undefined {
    if (!raw || typeof raw !== "object") return undefined;
    const r = raw as Record<string, unknown>;
    const loadouts: MatchLoadouts = {
        player: cleanLoadout(r.player),
        bots: cleanLoadout(r.bots),
        keepOnDeath: r.keepOnDeath !== false,
    };
    return isEmptyLoadout(loadouts.player) && isEmptyLoadout(loadouts.bots) ? undefined : loadouts;
}

export function isEmptyLoadout(l: MatchLoadout): boolean {
    return Object.values(l).every((t) => !t);
}
