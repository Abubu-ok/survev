// Game modes offered in the "Play vs Bots" menu on the home screen.

import { type MapDefKey, MapDefs } from "../../../shared/defs/mapDefs.ts";
import { TeamMode } from "../../../shared/gameConfig.ts";

export interface BotMatchMode {
    label: string;
    mapName: MapDefKey;
    /** the team size it starts on (faction modes: always this) */
    teamMode: TeamMode;
    /** not in the menus any more: kept so a pick saved from before still means the same (see resolveBotMode) */
    hidden?: boolean;
}

// Every mode but the faction ones can be played solo, duo or squad: the team size is picked on its own
// (TEAM_SIZES), so the names don't say it.
export const BOT_MATCH_MODES: BotMatchMode[] = [
    { label: "Normal", mapName: "main", teamMode: TeamMode.Solo },
    { label: "Duo", mapName: "main", teamMode: TeamMode.Duo, hidden: true },
    { label: "Squad", mapName: "main", teamMode: TeamMode.Squad, hidden: true },
    { label: "50v50", mapName: "faction", teamMode: TeamMode.Squad },
    { label: "25v25v25v25", mapName: "faction_multi", teamMode: TeamMode.Squad },
    { label: "Winter 25v25v25v25", mapName: "faction_multi_snow", teamMode: TeamMode.Squad },
    { label: "Woods", mapName: "woods", teamMode: TeamMode.Solo },
    { label: "Desert", mapName: "desert", teamMode: TeamMode.Solo },
    { label: "Savannah", mapName: "savannah", teamMode: TeamMode.Solo },
    { label: "Snow", mapName: "snow", teamMode: TeamMode.Solo },
    { label: "Potato", mapName: "potato", teamMode: TeamMode.Solo },
    // new modes go at the end: the menu remembers the picked mode by its position
    { label: "Potato 50v50", mapName: "faction_potato", teamMode: TeamMode.Squad },
    { label: "Spring 25v25v25v25", mapName: "faction_multi_spring", teamMode: TeamMode.Squad },
    { label: "Potato 25v25v25v25", mapName: "faction_multi_potato", teamMode: TeamMode.Squad },
    { label: "Spring", mapName: "main_spring", teamMode: TeamMode.Solo },
    { label: "Summer", mapName: "main_summer", teamMode: TeamMode.Solo },
    { label: "Remnant", mapName: "remnant", teamMode: TeamMode.Solo },
    { label: "Halloween", mapName: "halloween", teamMode: TeamMode.Solo },
    { label: "Cobalt", mapName: "cobalt", teamMode: TeamMode.Solo },
    { label: "Turkey", mapName: "turkey", teamMode: TeamMode.Solo },
    { label: "Birthday", mapName: "birthday", teamMode: TeamMode.Solo },
    { label: "Beach", mapName: "beach", teamMode: TeamMode.Solo },
    { label: "Potato Spring", mapName: "potato_spring", teamMode: TeamMode.Solo },
    { label: "Woods Snow", mapName: "woods_snow", teamMode: TeamMode.Solo },
    { label: "Woods Spring", mapName: "woods_spring", teamMode: TeamMode.Solo },
    { label: "Woods Summer", mapName: "woods_summer", teamMode: TeamMode.Solo },
    { label: "Turkey 25v25v25v25", mapName: "faction_multi_turkey", teamMode: TeamMode.Squad },
    { label: "Jungle", mapName: "jungle", teamMode: TeamMode.Solo },
    // Supernova's
    { label: "Winter 50v50", mapName: "faction_snow", teamMode: TeamMode.Squad },
    { label: "Night 50v50", mapName: "faction_night", teamMode: TeamMode.Squad },
    { label: "Woods 50v50", mapName: "faction_woods", teamMode: TeamMode.Squad },
    { label: "Spring Woods 50v50", mapName: "faction_woods_spring", teamMode: TeamMode.Squad },
    { label: "Cobalt 50v50", mapName: "faction_cobalt", teamMode: TeamMode.Squad },
    { label: "Savannah 25v25v25v25", mapName: "faction_multi_savannah", teamMode: TeamMode.Squad },
    { label: "Blizzard", mapName: "blizzard", teamMode: TeamMode.Solo },
];

/**
 * The menus' mode list, in the order shown: grouped into regular maps, 50v50 and 25v25v25v25, each alphabetical
 * after its plain mode (Normal, 50v50, 25v25v25v25). Only the order shown changes: a mode's id is still its place in BOT_MATCH_MODES.
 */
export function botModeMenu(): Array<{ group: string; modes: Array<{ idx: number; label: string }> }> {
    const groups = [
        { group: "Battle royale", modes: [] as Array<{ idx: number; label: string }> },
        { group: "50v50", modes: [] as Array<{ idx: number; label: string }> },
        { group: "25v25v25v25", modes: [] as Array<{ idx: number; label: string }> },
    ];
    BOT_MATCH_MODES.forEach((mode, idx) => {
        if (mode.hidden) return;
        const gameMode = MapDefs[mode.mapName].gameMode;
        const group = !gameMode.factionMode ? 0 : gameMode.multiFactionMode || (gameMode.factions ?? 2) > 2 ? 2 : 1;
        groups[group].modes.push({ idx, label: mode.label });
    });
    const plain = new Set(["Normal", "50v50", "25v25v25v25"]);
    const rank = (m: { label: string }) => (plain.has(m.label) ? 0 : 1);
    for (const g of groups) {
        g.modes.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label));
    }
    return groups.filter((g) => g.modes.length);
}

/** Fills a mode <select> from botModeMenu, a group of options per kind of mode. */
export function fillBotModeSelect(select: HTMLSelectElement): void {
    select.replaceChildren();
    for (const g of botModeMenu()) {
        const group = document.createElement("optgroup");
        group.label = g.group;
        for (const m of g.modes) group.append(new Option(m.label, `${m.idx}`));
        select.append(group);
    }
}

export const TEAM_SIZES: Array<{ teamMode: TeamMode; label: string }> = [
    { teamMode: TeamMode.Solo, label: "Solo" },
    { teamMode: TeamMode.Duo, label: "Duo" },
    { teamMode: TeamMode.Squad, label: "Squad" },
];

/** Faction modes have their own sides (squads of 4 on each); every other mode can be solo, duo or squad. */
export function teamSizePickable(modeIdx: number): boolean {
    const mode = BOT_MATCH_MODES[modeIdx] ?? BOT_MATCH_MODES[0];
    return !MapDefs[mode.mapName]?.gameMode.factionMode;
}

/**
 * A pick from the menu as it's shown there: an old hidden entry ("Duo", "Squad") becomes the one shown for its map,
 * with its team size.
 */
export function shownBotPick(modeIdx: number, teamMode?: number): { modeIdx: number; teamMode: TeamMode } {
    const idx = modeIdx >= 0 && modeIdx < BOT_MATCH_MODES.length ? modeIdx : 0;
    const mode = BOT_MATCH_MODES[idx];
    if (mode.hidden) {
        const shown = BOT_MATCH_MODES.findIndex((m) => !m.hidden && m.mapName === mode.mapName);
        return { modeIdx: Math.max(shown, 0), teamMode: mode.teamMode };
    }
    const size = TEAM_SIZES.find((s) => s.teamMode === teamMode);
    return { modeIdx: idx, teamMode: size?.teamMode ?? mode.teamMode };
}

/** The match to play: the mode picked, at the team size picked (faction modes keep their own). */
export function resolveBotMode(modeIdx: number, teamMode?: number): BotMatchMode {
    const pick = shownBotPick(modeIdx, teamMode);
    const mode = BOT_MATCH_MODES[pick.modeIdx];
    if (!teamSizePickable(pick.modeIdx)) return mode;
    const size = TEAM_SIZES.find((s) => s.teamMode === pick.teamMode)!;
    return { ...mode, teamMode: size.teamMode, label: `${mode.label} (${size.label})` };
}

/**
 * Most players an offline or hosted match can hold, on any map (the worker raises the map's own limit to fit).
 * As good as no limit: past a thousand or so it's the computer that can't keep up. What stops it going further is
 * the network's 16-bit object ids (65535, shared with every tree, crate and bit of loot): a full 3000-bot match
 * peaked at about 10000 objects at once.
 */
export const MAX_MATCH_PLAYERS = 10001;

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
