import { and, desc, eq, inArray, isNotNull, lt } from "drizzle-orm";
import { gunzipSync, gzipSync } from "node:zlib";
import { isGzip, isReplayFile, readReplayHead, type ReplayMeta } from "../../../shared/net/matchReplay.ts";
import type { SummaryPlayer } from "../../../shared/net/matchSummaryMsg.ts";
import { Config } from "../config.ts";
import { server } from "./apiServer.ts";
import { db } from "./db/index.ts";
import { type MatchStatsRow, replaysTable } from "./db/schema.ts";

/** most bytes of replays kept in memory (gzipped), newest first */
const MEMORY_BYTES = 48 * 1024 * 1024;
/** most replay files kept in the database: older ones are dropped, their stats kept (players keep copies too) */
const DB_KEEP = 150;
/** most matches' stats kept in memory (without a database they're lost on a restart) */
const MEMORY_MATCHES = 3000;
/** biggest replay taken (gzipped) */
export const MAX_REPLAY_BYTES = 24 * 1024 * 1024;

export interface ReplayInfo {
    gameId: string;
    mapName: string;
    teamMode: number;
    /** seconds */
    duration: number;
    /** ms since 1970 */
    createdAt: number;
    winningTeamId: number;
    /** everyone in it, with their stats */
    players: MatchStatsRow[];
    /** the replay file's size (gzipped): 0 when it isn't kept any more (the stats still are) */
    size: number;
}

const infoColumns = {
    gameId: replaysTable.gameId,
    mapName: replaysTable.mapName,
    teamMode: replaysTable.teamMode,
    duration: replaysTable.duration,
    createdAt: replaysTable.createdAt,
    winningTeamId: replaysTable.winningTeamId,
    players: replaysTable.players,
    size: replaysTable.size,
};

function fromRow(r: Omit<ReplayInfo, "createdAt"> & { createdAt: Date }): ReplayInfo {
    return { ...r, createdAt: r.createdAt.getTime() };
}

interface Stored {
    info: ReplayInfo;
    data: Uint8Array;
}

/**
 * Whole-match replays the game servers sent in (see Game.saveReplay), to be fetched by whoever played, and every
 * match's stats board.
 */
class ReplayStore {
    memory = new Map<string, Stored>();
    memoryBytes = 0;
    /** the stats of the newest matches, kept after their replays go */
    infos = new Map<string, ReplayInfo>();

    /** Takes a replay (gzipped or not): what's in it is checked, and it's kept gzipped. */
    async save(gameId: string, body: Uint8Array) {
        const raw = isGzip(body) ? gunzipSync(body) : body;
        if (!isReplayFile(raw)) throw new Error("Not a replay file");
        const { meta, board } = readReplayHead(raw);
        if (meta.gameId !== gameId) throw new Error("Replay is for another game");
        const data = isGzip(body) ? body : new Uint8Array(gzipSync(body));
        const info = infoOf(meta, board, data.length);
        this.remember({ info, data });

        if (!Config.database.enabled) return info;
        try {
            await db
                .insert(replaysTable)
                .values({
                    gameId,
                    mapName: info.mapName,
                    teamMode: info.teamMode,
                    duration: info.duration,
                    winningTeamId: info.winningTeamId,
                    players: info.players,
                    size: data.length,
                    data: Buffer.from(data),
                })
                .onConflictDoNothing();
            // only the newest files are kept: the older matches keep just their stats
            const cutoff = await db
                .select({ createdAt: replaysTable.createdAt })
                .from(replaysTable)
                .where(isNotNull(replaysTable.data))
                .orderBy(desc(replaysTable.createdAt))
                .offset(DB_KEEP - 1)
                .limit(1);
            if (cutoff[0]) {
                await db
                    .update(replaysTable)
                    .set({ data: null, size: 0 })
                    .where(and(lt(replaysTable.createdAt, cutoff[0].createdAt), isNotNull(replaysTable.data)));
            }
        } catch (err) {
            server.logger.error("Failed to save a replay to the database:", err);
        }
        return info;
    }

    remember(s: Stored) {
        this.infos.delete(s.info.gameId);
        this.infos.set(s.info.gameId, s.info);
        for (const id of this.infos.keys()) {
            if (this.infos.size <= MEMORY_MATCHES) break;
            this.infos.delete(id);
        }
        const old = this.memory.get(s.info.gameId);
        if (old) {
            this.memory.delete(s.info.gameId);
            this.memoryBytes -= old.data.length;
        }
        this.memory.set(s.info.gameId, s);
        this.memoryBytes += s.data.length;
        // (a Map keeps the order things went in: the oldest go first)
        for (const [id, o] of this.memory) {
            if (this.memoryBytes <= MEMORY_BYTES || this.memory.size <= 1) break;
            this.memory.delete(id);
            this.memoryBytes -= o.data.length;
            const info = this.infos.get(id);
            if (info) this.infos.set(id, { ...info, size: 0 });
        }
    }

    /** a replay's gzipped bytes, or undefined if it isn't kept (any more) */
    async get(gameId: string): Promise<Uint8Array | undefined> {
        const m = this.memory.get(gameId);
        if (m) return m.data;
        if (!Config.database.enabled) return undefined;
        const row = await db.query.replaysTable.findFirst({
            where: eq(replaysTable.gameId, gameId),
            columns: { data: true },
        });
        return row?.data ? new Uint8Array(row.data) : undefined;
    }

    /** what's kept for these matches (the ones that are: their stats, and whether the replay still is) */
    async infoFor(gameIds: string[]): Promise<ReplayInfo[]> {
        const found = new Map<string, ReplayInfo>();
        for (const id of gameIds) {
            const m = this.infos.get(id);
            if (m) found.set(id, m);
        }
        const rest = gameIds.filter((id) => !found.has(id));
        if (rest.length && Config.database.enabled) {
            const rows = await db.select(infoColumns).from(replaysTable).where(inArray(replaysTable.gameId, rest));
            for (const r of rows) found.set(r.gameId, fromRow(r));
        }
        return gameIds.map((id) => found.get(id)).filter((i): i is ReplayInfo => !!i);
    }

    /** the newest matches, newest first (with their replays, or only those that still have one) */
    async recent(limit: number, withReplay = false): Promise<ReplayInfo[]> {
        const out = new Map<string, ReplayInfo>();
        for (const s of [...this.infos.values()].reverse()) {
            if (!withReplay || s.size) out.set(s.gameId, s);
        }
        if (Config.database.enabled) {
            try {
                const rows = await db
                    .select(infoColumns)
                    .from(replaysTable)
                    .where(withReplay ? isNotNull(replaysTable.data) : undefined)
                    .orderBy(desc(replaysTable.createdAt))
                    .limit(limit);
                for (const r of rows) {
                    if (!out.has(r.gameId)) out.set(r.gameId, fromRow(r));
                }
            } catch (err) {
                server.logger.error("Failed to list replays:", err);
            }
        }
        return [...out.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
    }
}

function infoOf(meta: ReplayMeta, board: SummaryPlayer[], size: number): ReplayInfo {
    return {
        gameId: meta.gameId,
        mapName: meta.mapName,
        teamMode: meta.teamMode,
        duration: Math.round(meta.duration),
        createdAt: Math.round(meta.startedAt),
        winningTeamId: meta.winningTeamId,
        players: board,
        size,
    };
}

export const replayStore = new ReplayStore();
