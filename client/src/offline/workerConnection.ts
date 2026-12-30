// A Connection that talks to a game running in a Web Worker (offline mode)
// instead of a game server over a WebSocket.

import { Connection, ConnectionState } from "../../../shared/net/connection.ts";
import { cleanLoadouts, type MatchLoadouts } from "../../../shared/utils/matchLoadout.ts";
import { saveOfflineReplay } from "../replays/replayStorage.ts";
import { BALANCED_BOT_LEVEL, defaultBotsFor, MAX_MATCH_PLAYERS, maxBotsFor } from "./offlineModes.ts";

export type OfflineToWorker =
    | {
        type: "create";
        teamMode: number;
        mapName: string;
        botCount: number;
        botLevel: number;
        customBots: CustomBot[];
        /** when the player filled in the level boxes: each custom bot's level, then every other bot's (see planBots) */
        plan?: BotPlan;
        joinToken: string;
        /** a game hosted for other people (see client/src/host/): who's playing, and on which side */
        hosted?: HostedSetup;
        /** the bots are probability bots (see probabilityBots.ts) */
        probability?: boolean;
        /** everyone starts with level 3 armor and two random guns */
        gearedStart?: boolean;
        /** items for the player and for the bots, 10 seconds in */
        loadouts?: MatchLoadouts;
        /** only watch the bots (the menu's Spectate): no player of our own */
        spectate?: boolean;
        /** every bot is in when the match opens, instead of most of them arriving over the first minute */
        spawnAll?: boolean;
    }
    // (`conn`: whose messages these are in a hosted game; 0 or left out is the person whose page this is)
    | { type: "data"; data: ArrayBuffer; conn?: number }
    /** the player died: take over a living bot on their side (this one if possible) */
    | { type: "takeover"; playerId: number; conn?: number }
    /** one person left (hosted), or with no `conn` the whole match is over */
    | { type: "close"; conn?: number };

export type OfflineFromWorker =
    | { type: "open" }
    | { type: "data"; data: ArrayBuffer; conn?: number }
    /** the player now controls this player (see takeover above) */
    | { type: "takeover"; playerId: number; conn?: number }
    | { type: "close"; reason: string; conn?: number }
    /** the whole match's replay file, as the match stops (see Game.saveReplay); who the page's person was in it */
    | { type: "replay"; data: ArrayBuffer; playerId: number }
    /** the match has finished and the worker can go */
    | { type: "ended" };

/** The people in a hosted game: each one's connection number (0 = the host), join token and team. */
export interface HostedSetup {
    players: Array<{
        conn: number;
        joinToken: string;
        /** 0: wherever there's room. Faction maps: the side (1 red, 2 blue, 3 green, 4 orange); others: a squad number */
        team: number;
    }>;
    /** squads the host put people in also get bots to fill the empty seats */
    fillSquads: boolean;
}

export const OFFLINE_URL_PREFIX = "offline://";

/** A bot the player named (and maybe picked a level for: 0 = the match's level) on the home page. */
export interface CustomBot {
    name: string;
    level: number;
    /** which side it spawns on: one of the CUSTOM_TEAM values, or 1..CUSTOM_SQUADS for a squad of the player's bots */
    team: number;
}

/** Where a custom bot spawns (other than a numbered squad). */
export const CUSTOM_TEAM = { random: 0, mine: -1, enemy: -2 } as const;
/** How many numbered squads the player can sort their bots into. */
export const CUSTOM_SQUADS = 8;

/** Cleans up a custom bot list from the URL or saved settings: real names, sensible levels, no repeats. */
export function cleanCustomBots(list: unknown): CustomBot[] {
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    const out: CustomBot[] = [];
    for (const b of list) {
        const name = String(b?.name ?? "").trim().slice(0, 16);
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const level = Math.round(Number(b?.level) || 0);
        const team = Math.round(Number(b?.team) || 0);
        out.push({
            name,
            level: level >= 1 && level <= 10 ? level : 0,
            team: team >= CUSTOM_TEAM.enemy && team <= CUSTOM_SQUADS ? team : CUSTOM_TEAM.random,
        });
    }
    return out;
}

/** A saved set of bots to switch between: the named bots and the "bots per level" boxes. */
export interface BotLineup {
    name: string;
    bots: CustomBot[];
    levels: number[];
}

/** Most saved lineups. */
export const MAX_LINEUPS = 50;
/** Longest lineup name. */
export const LINEUP_NAME_LEN = 32;

/** Cleans up the saved lineups: named, no two with the same name, their bots and boxes tidied. */
export function cleanLineups(list: unknown): BotLineup[] {
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    const out: BotLineup[] = [];
    for (const l of list) {
        const name = String(l?.name ?? "").trim().slice(0, LINEUP_NAME_LEN);
        if (!name || seen.has(name.toLowerCase()) || out.length >= MAX_LINEUPS) continue;
        seen.add(name.toLowerCase());
        out.push({ name, bots: cleanCustomBots(l?.bots), levels: cleanLevelCounts(l?.levels) });
    }
    return out;
}

/** Two bot setups are the same (names, levels, teams and the level boxes). */
export function sameLineup(a: Omit<BotLineup, "name">, b: Omit<BotLineup, "name">): boolean {
    return JSON.stringify(cleanCustomBots(a.bots)) === JSON.stringify(cleanCustomBots(b.bots))
        && cleanLevelCounts(a.levels).join() === cleanLevelCounts(b.levels).join();
}

/** Most bots the level boxes can add up to. */
export const MAX_LEVEL_BOX_BOTS = MAX_MATCH_PLAYERS - 1;

/** Tidies the "bots per level" boxes: 10 whole numbers, none negative, adding up to MAX_LEVEL_BOX_BOTS at most. */
export function cleanLevelCounts(list: unknown): number[] {
    const out: number[] = [];
    let left = MAX_LEVEL_BOX_BOTS;
    for (let i = 0; i < 10; i++) {
        const n = Math.min(Math.max(0, Math.floor(Number(Array.isArray(list) ? list[i] : 0) || 0)), left);
        out.push(n);
        left -= n;
    }
    return out;
}

/** Which level every bot in the match gets, worked out from the level boxes and the custom bots. */
export interface BotPlan {
    /** one per custom bot, in order */
    custom: number[];
    /** the rest of the bots (random names) */
    rest: number[];
}

/**
 * The boxes say exactly how many bots of each level there are. A custom bot with its own level takes one of that
 * level's spots if there is one (it's just a named one of them) and is extra otherwise; one set to "Match level"
 * takes any spot. Never more than maxBots in all.
 */
export function planBots(levelCounts: number[], customBots: CustomBot[], maxBots: number): BotPlan {
    const pool: number[] = [];
    levelCounts.forEach((n, i) => {
        for (let k = 0; k < n; k++) pool.push(i + 1);
    });
    // shuffled, so levels spread over teams instead of the first squads all getting level 1
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const custom: number[] = [];
    for (const c of customBots.slice(0, maxBots)) {
        if (c.level) {
            const i = pool.indexOf(c.level);
            if (i >= 0) pool.splice(i, 1);
            custom.push(c.level);
        } else {
            custom.push(pool.pop() ?? 5);
        }
    }
    return { custom, rest: pool.slice(0, Math.max(0, maxBots - custom.length)) };
}

/** Builds the pseudo game URL that makes Game.tryJoinGame start an offline match. */
export function makeOfflineUrl(
    teamMode: number,
    mapName = "main",
    botCount = 0,
    botLevel = 5,
    customBots: CustomBot[] = [],
    levelCounts?: number[],
    probability = false,
    gearedStart = false,
    loadouts?: MatchLoadouts,
    spectate = false,
    spawnAll = false,
) {
    const params = new URLSearchParams({ teamMode: `${teamMode}`, map: mapName, level: `${botLevel}` });
    if (spectate) params.set("watch", "1");
    if (probability) params.set("prob", "1");
    if (gearedStart) params.set("geared", "1");
    if (spawnAll) params.set("all", "1");
    if (loadouts) params.set("loadouts", JSON.stringify(loadouts));
    if (botCount > 0) params.set("bots", `${botCount}`);
    if (customBots.length) params.set("custom", JSON.stringify(customBots));
    if (levelCounts?.some((n) => n > 0)) params.set("levels", cleanLevelCounts(levelCounts).join(","));
    return `${OFFLINE_URL_PREFIX}game?${params.toString()}`;
}

export function isOfflineUrl(url: string) {
    return url.startsWith(OFFLINE_URL_PREFIX);
}

/** A worker running a whole match (a bot match, or a game hosted for friends). */
export function createGameWorker(name = "survev-offline-game") {
    return new Worker(new URL("./offlineWorker.ts", import.meta.url), { type: "module", name });
}

export class WorkerConnection extends Connection {
    private worker: Worker;
    private _state = ConnectionState.Connecting;
    /** called with the new player's id after a takeOver worked */
    onTakeOver?: (playerId: number) => void;
    /** the worker is let go once it has sent the match's replay (or after this, if it doesn't) */
    private endTimer?: ReturnType<typeof setTimeout>;

    get state(): ConnectionState {
        return this._state;
    }

    get bufferedAmount(): number {
        return 0;
    }

    constructor(url: string, joinToken: string) {
        super();

        const params = new URL(url.replace(OFFLINE_URL_PREFIX, "http://offline/")).searchParams;
        const teamMode = Number(params.get("teamMode")) || 1;
        const mapName = params.get("map") || "main";
        const requested = Number(params.get("bots")) || defaultBotsFor(mapName, teamMode);
        let botCount = Math.min(Math.max(1, Math.floor(requested)), maxBotsFor(mapName));
        const botLevel = Math.min(Math.max(1, Math.round(Number(params.get("level")) || 5)), BALANCED_BOT_LEVEL);
        let customBots: CustomBot[] = [];
        try {
            customBots = cleanCustomBots(JSON.parse(params.get("custom") ?? "[]"));
        } catch {
            customBots = [];
        }
        // the level boxes, if filled in: they set the bot count themselves
        let plan: BotPlan | undefined;
        const levels = params.get("levels");
        if (levels) {
            plan = planBots(cleanLevelCounts(levels.split(",")), customBots, maxBotsFor(mapName));
            botCount = Math.max(1, plan.custom.length + plan.rest.length);
            if (!plan.rest.length && !plan.custom.length) plan = undefined;
        }
        customBots = customBots.slice(0, botCount);

        this.worker = createGameWorker();

        this.worker.onmessage = (e: MessageEvent<OfflineFromWorker>) => {
            const msg = e.data;
            // (only ever one person here; a hosted game's worker is looked after by its HostSession)
            if ("conn" in msg && msg.conn) return;
            if (msg.type === "replay") {
                void saveOfflineReplay(new Uint8Array(msg.data), msg.playerId);
                return;
            }
            if (msg.type === "ended") {
                this.letGo();
                return;
            }
            // (we've left: only the replay is still wanted)
            if (this._state === ConnectionState.Closed) return;
            switch (msg.type) {
                case "open":
                    this._state = ConnectionState.Open;
                    this.onOpen();
                    break;
                case "data":
                    this.onMessage(msg.data);
                    break;
                case "takeover":
                    this.onTakeOver?.(msg.playerId);
                    break;
                case "close":
                    this.finish(1000, msg.reason);
                    break;
            }
        };
        this.worker.onerror = (e) => {
            console.error("Offline game worker error:", e.message);
            this.onError();
            this.finish(1011, "server_crashed");
            this.letGo();
        };

        const probability = params.get("prob") === "1";
        const gearedStart = params.get("geared") === "1";
        const spawnAll = params.get("all") === "1";
        let loadouts: MatchLoadouts | undefined;
        try {
            loadouts = cleanLoadouts(JSON.parse(params.get("loadouts") ?? "null"));
        } catch {
            loadouts = undefined;
        }
        this.post({
            type: "create",
            teamMode,
            mapName,
            botCount,
            botLevel,
            customBots,
            plan,
            joinToken,
            probability,
            gearedStart,
            loadouts,
            spectate: params.get("watch") === "1",
            spawnAll,
        });
    }

    private post(msg: OfflineToWorker, transfer: Transferable[] = []) {
        this.worker.postMessage(msg, transfer);
    }

    private finish(code: number, reason: string) {
        if (this._state === ConnectionState.Closed) return;
        this._state = ConnectionState.Closed;
        // (it sends the match's replay as it stops, then says it's done: see letGo)
        this.endTimer = setTimeout(() => this.letGo(), 15000);
        this.onClose(code, reason);
    }

    private letGo() {
        clearTimeout(this.endTimer);
        this.worker.terminate();
    }

    send(data: BufferSource): void {
        if (this._state !== ConnectionState.Open) return;
        let buf: ArrayBuffer;
        if (ArrayBuffer.isView(data)) {
            buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
        } else {
            buf = (data as ArrayBuffer).slice(0);
        }
        this.post({ type: "data", data: buf }, [buf]);
    }

    /** After dying: play on as a living bot teammate (`playerId` if it's one, otherwise the closest). */
    takeOver(playerId: number) {
        if (this._state === ConnectionState.Open) this.post({ type: "takeover", playerId });
    }

    close(_reason?: string): void {
        if (this._state === ConnectionState.Closed) return;
        this.post({ type: "close" });
        this.finish(1000, "");
    }
}
