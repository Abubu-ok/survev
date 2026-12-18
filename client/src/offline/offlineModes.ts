// Game modes offered in the "Play vs Bots" menu on the home screen.

import { type MapDefKey, MapDefs } from "../../../shared/defs/mapDefs.ts";
import { TeamMode } from "../../../shared/gameConfig.ts";

export interface BotMatchMode {
    label: string;
    mapName: MapDefKey;
    teamMode: TeamMode;
}

export const BOT_MATCH_MODES: BotMatchMode[] = [
    { label: "Solo", mapName: "main", teamMode: TeamMode.Solo },
    { label: "Duo", mapName: "main", teamMode: TeamMode.Duo },
    { label: "Squad", mapName: "main", teamMode: TeamMode.Squad },
    { label: "50v50", mapName: "faction", teamMode: TeamMode.Squad },
    { label: "25v25v25v25", mapName: "faction_multi", teamMode: TeamMode.Squad },
    { label: "Winter 25v25v25v25", mapName: "faction_multi_snow", teamMode: TeamMode.Squad },
    { label: "Woods (Solo)", mapName: "woods", teamMode: TeamMode.Solo },
    { label: "Desert (Solo)", mapName: "desert", teamMode: TeamMode.Solo },
    { label: "Savannah (Solo)", mapName: "savannah", teamMode: TeamMode.Solo },
    { label: "Snow (Solo)", mapName: "snow", teamMode: TeamMode.Solo },
    { label: "Potato (Solo)", mapName: "potato", teamMode: TeamMode.Solo },
    // new modes go at the end: the menu remembers the picked mode by its position
    { label: "50v50 Potato", mapName: "faction_potato", teamMode: TeamMode.Squad },
    { label: "Spring 25v25v25v25", mapName: "faction_multi_spring", teamMode: TeamMode.Squad },
    { label: "Potato 25v25v25v25", mapName: "faction_multi_potato", teamMode: TeamMode.Squad },
    { label: "Spring (Solo)", mapName: "main_spring", teamMode: TeamMode.Solo },
    { label: "Summer (Solo)", mapName: "main_summer", teamMode: TeamMode.Solo },
    { label: "Remnant (Solo)", mapName: "remnant", teamMode: TeamMode.Solo },
    { label: "Halloween (Solo)", mapName: "halloween", teamMode: TeamMode.Solo },
    { label: "Cobalt (Solo)", mapName: "cobalt", teamMode: TeamMode.Solo },
    { label: "Turkey (Solo)", mapName: "turkey", teamMode: TeamMode.Solo },
    { label: "Birthday (Solo)", mapName: "birthday", teamMode: TeamMode.Solo },
    { label: "Beach (Solo)", mapName: "beach", teamMode: TeamMode.Solo },
    { label: "Potato Spring (Solo)", mapName: "potato_spring", teamMode: TeamMode.Solo },
    { label: "Woods Snow (Solo)", mapName: "woods_snow", teamMode: TeamMode.Solo },
    { label: "Woods Spring (Solo)", mapName: "woods_spring", teamMode: TeamMode.Solo },
    { label: "Woods Summer (Solo)", mapName: "woods_summer", teamMode: TeamMode.Solo },
];

/**
 * Most players an offline match can hold, on any map (the worker raises the map's own limit to fit).
 * Player lists, team and group ids go over the network in 16 bits and the server hands out up to
 * 1023 group ids, so this could go higher; past a few hundred the browser just can't keep up.
 */
export const MAX_MATCH_PLAYERS = 401;

/** Bot level slider value meaning "balanced": each bot gets its own level, mostly around 5. */
export const BALANCED_BOT_LEVEL = 11;

/** Above this many bots most computers start to lag, so the menu shows a warning. */
export const LAG_WARNING_BOTS = 200;

/** Most bots a mode can hold (everyone but the human player). */
export function maxBotsFor(_mapName: string): number {
    return MAX_MATCH_PLAYERS - 1;
}

/** Bot count used when the player doesn't pick one: a full lobby feel without melting the CPU. */
export function defaultBotsFor(mapName: string, teamMode: number): number {
    const def = MapDefs[mapName as MapDefKey];
    if (def?.gameMode.factionMode) return Math.max(1, def.gameMode.maxPlayers - 1);
    return teamMode === TeamMode.Solo ? 29 : 31;
}
