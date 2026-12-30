import { gzipReplay, isGzip, readReplayHead, type ReplayMeta, unzipReplay } from "../../../shared/net/matchReplay.ts";
import type { SummaryPlayer } from "../../../shared/net/matchSummaryMsg.ts";
import type { MatchInfo } from "./matchStats.ts";

/**
 * The replays kept in this browser (IndexedDB): every bot match's as it ends, and every online match's once the
 * server has it (see syncPlayed). What each one is goes in one store and its bytes in another, so listing them doesn't
 * read them all. A third keeps every match's stats (the match history): those stay after the replay is gone.
 */

export interface SavedReplay {
    gameId: string;
    meta: ReplayMeta;
    /** when it was saved here (ms since 1970) */
    savedAt: number;
    /** who you were in it (0: you only watched) */
    playerId: number;
    /** gzipped bytes */
    size: number;
    /** played in this browser against bots (or hosted) */
    offline: boolean;
    /** kept however many newer ones come (otherwise only the newest are) */
    pinned: boolean;
    /** how many were in it, and how you did (if you played) */
    players: number;
    you?: { name: string; kills: number; won: boolean; died: boolean };
}

/** A match in the history: everyone's stats, kept for good (the replay itself may not be). */
export interface MatchRecord {
    gameId: string;
    meta: ReplayMeta;
    board: SummaryPlayer[];
    /** who you were in it (0: you only watched) */
    playerId: number;
    offline: boolean;
    savedAt: number;
}

/** An online match played: its replay is fetched from the server once the match is over. */
export interface PlayedMatch {
    gameId: string;
    /** the API server it came from */
    apiUrl: string;
    playedAt: number;
    playerId: number;
    spectated: boolean;
    /** fetch tries so far */
    tries: number;
}

/** most replays kept (pinned ones don't count) */
export const KEEP_REPLAYS = 60;
/** a match's replay that still isn't there after this long won't be (the server lost it, or never had it) */
const GIVE_UP_MS = 3 * 60 * 60 * 1000;
/** most matches kept in the history (the oldest go first) */
export const KEEP_MATCHES = 5000;
const PLAYED_KEY = "survev-played-matches";

const DB_NAME = "survev-replays";
const META = "meta";
const DATA = "data";
const MATCHES = "matches";
const STORES = [META, DATA, MATCHES];

let dbPromise: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
    const open = (version?: number): Promise<IDBDatabase> =>
        new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, version);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "gameId" });
                if (!db.objectStoreNames.contains(DATA)) db.createObjectStore(DATA);
                if (!db.objectStoreNames.contains(MATCHES)) db.createObjectStore(MATCHES, { keyPath: "gameId" });
            };
            req.onsuccess = () => {
                const db = req.result;
                // (made without its stores somehow, or before the history: a version up adds them)
                if (STORES.some((s) => !db.objectStoreNames.contains(s))) {
                    const next = db.version + 1;
                    db.close();
                    open(next).then(resolve, reject);
                    return;
                }
                resolve(db);
            };
            req.onerror = () => reject(req.error);
        });
    dbPromise ??= open().catch((err) => {
        dbPromise = undefined;
        throw err;
    });
    return dbPromise;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function finished(tx: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

type Listener = () => void;
const listeners = new Set<Listener>();

/** called whenever the list changes */
export function onReplaysChanged(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

function changed() {
    for (const fn of listeners) fn();
}

export async function listReplays(): Promise<SavedReplay[]> {
    const db = await openDb();
    const all = await done(db.transaction(META).objectStore(META).getAll() as IDBRequest<SavedReplay[]>);
    return all.sort((a, b) => b.meta.startedAt - a.meta.startedAt);
}

export async function hasReplay(gameId: string) {
    const db = await openDb();
    return !!(await done(db.transaction(META).objectStore(META).getKey(gameId)));
}

/** a saved replay's file (not gzipped) */
export async function loadReplay(gameId: string): Promise<Uint8Array | undefined> {
    const db = await openDb();
    const data = await done(db.transaction(DATA).objectStore(DATA).get(gameId) as IDBRequest<Uint8Array | undefined>);
    return data ? unzipReplay(data) : undefined;
}

/** a saved replay's file as it's kept (gzipped), to download */
export async function loadReplayZipped(gameId: string): Promise<Uint8Array | undefined> {
    const db = await openDb();
    return done(db.transaction(DATA).objectStore(DATA).get(gameId) as IDBRequest<Uint8Array | undefined>);
}

/** Keeps a replay file (gzipped or not). Returns what it was saved as. */
export async function saveReplay(
    bytes: Uint8Array,
    info: { playerId: number; offline: boolean; pinned?: boolean },
): Promise<SavedReplay> {
    const raw = await unzipReplay(bytes);
    const { meta, board } = readReplayHead(raw);
    const zipped = isGzip(bytes) ? bytes : await gzipReplay(bytes);
    const db = await openDb();
    const old = await done(db.transaction(META).objectStore(META).get(meta.gameId) as IDBRequest<SavedReplay>);
    const playerId = old?.playerId || info.playerId;
    const me = board.find((b) => b.id === playerId);
    const saved: SavedReplay = {
        gameId: meta.gameId,
        meta,
        savedAt: Date.now(),
        // (fetched again: who you were stays as it was)
        playerId,
        size: zipped.length,
        offline: info.offline,
        pinned: !!(old?.pinned || info.pinned),
        players: board.length,
        you: me
            ? {
                name: me.name,
                kills: me.kills,
                won: !!meta.winningTeamId && me.teamId === meta.winningTeamId,
                died: me.dead,
            }
            : undefined,
    };
    const tx = db.transaction([META, DATA, MATCHES], "readwrite");
    tx.objectStore(META).put(saved);
    tx.objectStore(DATA).put(zipped, meta.gameId);
    tx.objectStore(MATCHES).put(
        {
            gameId: meta.gameId,
            meta,
            board,
            playerId,
            offline: info.offline,
            savedAt: saved.savedAt,
        } satisfies MatchRecord,
    );
    await finished(tx);
    await prune();
    changed();
    return saved;
}

/** Deletes a replay (its stats stay in the match history). */
export async function deleteReplay(gameId: string) {
    const db = await openDb();
    const tx = db.transaction([META, DATA], "readwrite");
    tx.objectStore(META).delete(gameId);
    tx.objectStore(DATA).delete(gameId);
    await finished(tx);
    changed();
}

export async function setPinned(gameId: string, pinned: boolean) {
    const db = await openDb();
    const tx = db.transaction(META, "readwrite");
    const store = tx.objectStore(META);
    const r = await done(store.get(gameId) as IDBRequest<SavedReplay | undefined>);
    if (r) store.put({ ...r, pinned });
    await finished(tx);
    changed();
}

/** only the newest KEEP_REPLAYS are kept (besides pinned ones) */
async function prune() {
    const all = await listReplays();
    const extra = all.filter((r) => !r.pinned).slice(KEEP_REPLAYS);
    for (const r of extra) await deleteReplay(r.gameId);
}

// --- the match history ---

/** a history entry as the stats pop-up and the downloads take it */
export function matchInfoOf(r: MatchRecord): MatchInfo {
    return {
        gameId: r.gameId,
        mapName: r.meta.mapName,
        teamMode: r.meta.teamMode,
        startedAt: r.meta.startedAt,
        duration: r.meta.duration,
        winningTeamId: r.meta.winningTeamId,
        board: r.board,
        youId: r.playerId,
        offline: r.offline,
    };
}

let backfilled = false;

/** every match in the history, newest first */
export async function listMatches(): Promise<MatchRecord[]> {
    const db = await openDb();
    let all = await done(db.transaction(MATCHES).objectStore(MATCHES).getAll() as IDBRequest<MatchRecord[]>);
    if (!backfilled) {
        // (replays saved before there was a history: their stats are read from them, once)
        backfilled = true;
        const have = new Set(all.map((m) => m.gameId));
        let added = false;
        for (const r of await listReplays()) {
            if (have.has(r.gameId)) continue;
            try {
                const bytes = await loadReplay(r.gameId);
                if (!bytes) continue;
                await putMatch({
                    gameId: r.gameId,
                    meta: r.meta,
                    board: readReplayHead(bytes).board,
                    playerId: r.playerId,
                    offline: r.offline,
                    savedAt: r.savedAt,
                });
                added = true;
            } catch {
                // (unreadable: left out)
            }
        }
        if (added) all = await done(db.transaction(MATCHES).objectStore(MATCHES).getAll() as IDBRequest<MatchRecord[]>);
    }
    return all.sort((a, b) => b.meta.startedAt - a.meta.startedAt);
}

async function putMatch(m: MatchRecord) {
    const db = await openDb();
    const tx = db.transaction(MATCHES, "readwrite");
    tx.objectStore(MATCHES).put(m);
    await finished(tx);
}

/** Keeps matches' stats (from the server, or a backup). Who you were is kept if it was known already. */
export async function saveMatches(list: MatchRecord[]) {
    if (!list.length) return;
    const db = await openDb();
    const tx = db.transaction(MATCHES, "readwrite");
    const store = tx.objectStore(MATCHES);
    for (const m of list) {
        const req = store.get(m.gameId) as IDBRequest<MatchRecord | undefined>;
        req.onsuccess = () => {
            const old = req.result;
            store.put({ ...m, playerId: old?.playerId || m.playerId, offline: old?.offline ?? m.offline });
        };
    }
    await finished(tx);
    const all = await done(db.transaction(MATCHES).objectStore(MATCHES).getAllKeys());
    if (all.length > KEEP_MATCHES) {
        const oldest = (await listMatches()).slice(KEEP_MATCHES);
        const tx = db.transaction(MATCHES, "readwrite");
        for (const o of oldest) tx.objectStore(MATCHES).delete(o.gameId);
        await finished(tx);
    }
    changed();
}

/** Forgets a match: its stats, and its replay if that's here. */
export async function deleteMatch(gameId: string) {
    const db = await openDb();
    const tx = db.transaction([META, DATA, MATCHES], "readwrite");
    for (const s of [META, DATA, MATCHES]) tx.objectStore(s).delete(gameId);
    await finished(tx);
    changed();
}

// --- backups: every replay and the whole history in one file, to keep or move to another browser ---

const BACKUP_MAGIC = [0x53, 0x56, 0x52, 0x42]; // "SVRB"

export function isBackupFile(bytes: Uint8Array) {
    return BACKUP_MAGIC.every((b, i) => bytes[i] === b);
}

export async function exportBackup(): Promise<Uint8Array> {
    const matches = await listMatches();
    const replays = await listReplays();
    const files: Uint8Array[] = [];
    for (const r of replays) {
        const data = await loadReplayZipped(r.gameId);
        if (data) files.push(data);
    }
    const json = new TextEncoder().encode(
        JSON.stringify({ version: 1, matches, replays: replays.map((r) => ({ gameId: r.gameId, pinned: r.pinned })) }),
    );
    const size = 4 + 4 + json.length + 4 + files.reduce((n, f) => n + 4 + f.length, 0);
    const out = new Uint8Array(size);
    const view = new DataView(out.buffer);
    out.set(BACKUP_MAGIC, 0);
    let at = 4;
    view.setUint32(at, json.length, true);
    out.set(json, at + 4);
    at += 4 + json.length;
    view.setUint32(at, files.length, true);
    at += 4;
    for (const f of files) {
        view.setUint32(at, f.length, true);
        out.set(f, at + 4);
        at += 4 + f.length;
    }
    return out;
}

/** Brings a backup in (adding to what's here). Returns how many replays and matches it had. */
export async function importBackup(bytes: Uint8Array) {
    if (!isBackupFile(bytes)) throw new Error("not a backup file");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let at = 4;
    const jsonLen = view.getUint32(at, true);
    const head = JSON.parse(new TextDecoder().decode(bytes.subarray(at + 4, at + 4 + jsonLen))) as {
        matches: MatchRecord[];
        replays: Array<{ gameId: string; pinned: boolean }>;
    };
    at += 4 + jsonLen;
    const records = new Map(head.matches.map((m) => [m.gameId, m]));
    const pinned = new Set(head.replays.filter((r) => r.pinned).map((r) => r.gameId));
    let replays = 0;
    const count = view.getUint32(at, true);
    at += 4;
    for (let i = 0; i < count; i++) {
        const len = view.getUint32(at, true);
        const file = bytes.slice(at + 4, at + 4 + len);
        at += 4 + len;
        try {
            const raw = await unzipReplay(file);
            const id = readReplayHead(raw).meta.gameId;
            const rec = records.get(id);
            await saveReplay(file, {
                playerId: rec?.playerId ?? 0,
                offline: rec?.offline ?? false,
                pinned: pinned.has(id),
            });
            replays++;
        } catch {
            // (a broken one: skipped)
        }
    }
    await saveMatches(head.matches);
    changed();
    return { replays, matches: head.matches.length };
}

/** A bot match's (or hosted match's) replay, straight from the game in this browser. */
export async function saveOfflineReplay(bytes: Uint8Array, playerId: number) {
    try {
        await saveReplay(bytes, { playerId, offline: true });
    } catch (err) {
        console.error("Couldn't save the match's replay:", err);
    }
}

// --- online matches: remembered as they're joined, their replays fetched once they're over ---

export function playedMatches(): PlayedMatch[] {
    try {
        const list = JSON.parse(localStorage.getItem(PLAYED_KEY) ?? "[]");
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function setPlayed(list: PlayedMatch[]) {
    try {
        localStorage.setItem(PLAYED_KEY, JSON.stringify(list.slice(0, 50)));
    } catch {
        // (storage full or off: they just won't be fetched)
    }
}

export function rememberMatch(m: Omit<PlayedMatch, "tries" | "playedAt">) {
    const list = playedMatches().filter((p) => p.gameId !== m.gameId);
    list.unshift({ ...m, playedAt: Date.now(), tries: 0 });
    setPlayed(list);
}

/** who you were in a match you joined (known once the server says) */
export function setMatchPlayer(gameId: string, playerId: number) {
    const list = playedMatches();
    const m = list.find((p) => p.gameId === gameId);
    if (!m || !playerId) return;
    m.playerId = playerId;
    setPlayed(list);
}

let syncing: Promise<number> | undefined;

/**
 * Fetches the replays of online matches played here that are over by now, and keeps them. Ones still going are
 * tried again next time; ones the server doesn't have after a few hours are given up on. Returns how many came in.
 */
export function syncPlayed(): Promise<number> {
    syncing ??= (async () => {
        let got = 0;
        const list = playedMatches();
        const keep: PlayedMatch[] = [];
        for (const m of list) {
            if (await hasReplay(m.gameId).catch(() => false)) continue;
            try {
                const res = await fetch(`${m.apiUrl}/api/replay/${encodeURIComponent(m.gameId)}`);
                if (res.ok) {
                    await saveReplay(new Uint8Array(await res.arrayBuffer()), {
                        playerId: m.playerId,
                        offline: false,
                    });
                    got++;
                    continue;
                }
            } catch {
                // (server asleep or unreachable: next time)
            }
            m.tries++;
            if (Date.now() - m.playedAt < GIVE_UP_MS) keep.push(m);
        }
        // (anything remembered while this ran stays too)
        const now = playedMatches().filter((p) => !list.some((o) => o.gameId === p.gameId));
        setPlayed([...now, ...keep]);
        return got;
    })().finally(() => {
        syncing = undefined;
    });
    return syncing;
}

/** online matches whose replays haven't come in yet */
export function pendingMatches() {
    return playedMatches();
}
