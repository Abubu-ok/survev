import type {
    Highlight,
    HighlightBuilding,
    HighlightDoor,
    HighlightEntry,
    HighlightEvent,
    HighlightExplosion,
    HighlightObstacle,
    HighlightProp,
    HighlightStructure,
    SummaryPlayer,
} from "./matchSummaryMsg.ts";
import { GAS_EVERY, HighlightKind } from "./matchSummaryMsg.ts";

/**
 * A whole match, saved: every player everywhere on the map from start to end, every bullet, explosion, kill, door
 * and broken obstacle, the map itself and the final stats board. Read back into a Highlight, it plays in the same
 * viewer as the end-of-match clips (see ReplayView), with the whole map to fly around.
 *
 * The file is plain bytes (see ByteWriter), usually gzipped on top (the reader takes either).
 */

/** "SVRP" */
export const REPLAY_MAGIC = 0x53565250;
export const REPLAY_VERSION = 1;
/** seconds between frames of a whole-match replay */
export const REPLAY_FRAME_DT = 0.1;
/** positions are kept to a sixteenth of a unit */
const POS_STEP = 16;
/** "nothing" in a string index */
const NONE = 65535;

export interface ReplayMeta {
    gameId: string;
    mapName: string;
    teamMode: number;
    /** when it started (ms since 1970) */
    startedAt: number;
    /** seconds */
    duration: number;
    winningTeamId: number;
    /** the player the replay follows at first (the winner, or whoever got the most kills) */
    starId: number;
}

export interface MatchReplay {
    meta: ReplayMeta;
    /** the map, as the game sends it (a serialized MapMsg, starting with its message type) */
    map: Uint8Array;
    board: SummaryPlayer[];
    clip: Highlight;
}

/** Bytes that grow as they're written. */
export class ByteWriter {
    buf: Uint8Array<ArrayBuffer>;
    view: DataView;
    len = 0;

    constructor(size = 1 << 16) {
        this.buf = new Uint8Array(size);
        this.view = new DataView(this.buf.buffer);
    }

    room(n: number) {
        if (this.len + n <= this.buf.length) return;
        let size = this.buf.length * 2;
        while (size < this.len + n) size *= 2;
        const buf = new Uint8Array(size);
        buf.set(this.buf.subarray(0, this.len));
        this.buf = buf;
        this.view = new DataView(buf.buffer);
    }

    u8(v: number) {
        this.room(1);
        this.view.setUint8(this.len, v);
        this.len += 1;
    }

    u16(v: number) {
        this.room(2);
        this.view.setUint16(this.len, Math.min(Math.max(Math.round(v), 0), 65535), true);
        this.len += 2;
    }

    u32(v: number) {
        this.room(4);
        this.view.setUint32(this.len, Math.min(Math.max(Math.round(v), 0), 4294967295), true);
        this.len += 4;
    }

    f32(v: number) {
        this.room(4);
        this.view.setFloat32(this.len, v, true);
        this.len += 4;
    }

    f64(v: number) {
        this.room(8);
        this.view.setFloat64(this.len, v, true);
        this.len += 8;
    }

    /** a map position, to a sixteenth of a unit */
    pos(v: number) {
        this.u16(v * POS_STEP);
    }

    /** a string index, or "none" for -1 */
    idx(i: number) {
        this.u16(i < 0 ? NONE : i);
    }

    str(s: string) {
        const bytes = new TextEncoder().encode(s);
        this.u16(bytes.length);
        this.bytes(bytes);
    }

    bytes(b: Uint8Array) {
        this.room(b.length);
        this.buf.set(b, this.len);
        this.len += b.length;
    }

    /** a length, then the bytes */
    block(b: Uint8Array) {
        this.u32(b.length);
        this.bytes(b);
    }

    finish(): Uint8Array<ArrayBuffer> {
        return this.buf.slice(0, this.len);
    }
}

export class ByteReader {
    view: DataView;
    at = 0;

    constructor(readonly buf: Uint8Array) {
        this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    }

    u8() {
        return this.view.getUint8(this.at++);
    }

    u16() {
        const v = this.view.getUint16(this.at, true);
        this.at += 2;
        return v;
    }

    u32() {
        const v = this.view.getUint32(this.at, true);
        this.at += 4;
        return v;
    }

    f32() {
        const v = this.view.getFloat32(this.at, true);
        this.at += 4;
        return v;
    }

    f64() {
        const v = this.view.getFloat64(this.at, true);
        this.at += 8;
        return v;
    }

    pos() {
        return this.u16() / POS_STEP;
    }

    idx() {
        const i = this.u16();
        return i === NONE ? -1 : i;
    }

    str() {
        const n = this.u16();
        return new TextDecoder().decode(this.bytes(n));
    }

    bytes(n: number) {
        const b = this.buf.subarray(this.at, this.at + n);
        this.at += n;
        return b;
    }

    block() {
        return this.bytes(this.u32());
    }
}

/** One frame of the recording, written as it's taken (see writeFrame). */
export interface ReplayFrameEntry {
    /** index into the replay's ids */
    idx: number;
    x: number;
    y: number;
    dir: number;
    /** downed 1, fired 2, swung 4, layer (0-3) << 3, backpack level << 5 */
    flags: number;
    weapon: number;
    helmet: number;
    health: number;
}

export function writeFrame(
    w: ByteWriter,
    entries: ReplayFrameEntry[],
    props: HighlightProp[],
    gas: { x: number; y: number; rad: number },
) {
    w.u16(entries.length);
    for (const e of entries) {
        w.u16(e.idx);
        w.pos(e.x);
        w.pos(e.y);
        const turn = (((e.dir / (Math.PI * 2)) % 1) + 1) % 1;
        w.u8(Math.round(turn * 255) % 256);
        w.u8(e.flags);
        w.idx(e.weapon);
        w.idx(e.helmet);
        w.u8(Math.min(Math.max(Math.round(e.health), 0), 255));
    }
    const n = Math.min(props.length, 255);
    w.u8(n);
    for (let i = 0; i < n; i++) {
        const p = props[i];
        w.idx(p.type);
        w.pos(p.x);
        w.pos(p.y);
        w.u8(Math.min(Math.max(p.z, 0), 15.9) * 16);
        w.u8(p.layer & 3);
    }
    w.pos(gas.x);
    w.pos(gas.y);
    w.pos(gas.rad);
}

/** A bullet's whole flight, written when it stops. `t`: seconds from the start of the recording. */
export function writeBullet(
    w: ByteWriter,
    b: { t: number; dur: number; x0: number; y0: number; x1: number; y1: number; type: number; layer: number },
) {
    w.f32(b.t);
    w.u16(b.dur * 1000);
    w.pos(b.x0);
    w.pos(b.y0);
    w.pos(b.x1);
    w.pos(b.y1);
    w.idx(b.type);
    w.u8(b.layer & 3);
}

/** What the recorder hands over to make a file of (see encodeReplay). */
export interface ReplayParts {
    meta: ReplayMeta;
    map: Uint8Array;
    board: SummaryPlayer[];
    ids: number[];
    strings: string[];
    outfits: number[];
    frameCount: number;
    /** every frame, as written by writeFrame */
    frames: Uint8Array;
    bulletCount: number;
    /** every bullet, as written by writeBullet */
    bullets: Uint8Array;
    explosions: HighlightExplosion[];
    events: HighlightEvent[];
    obstacles: HighlightObstacle[];
    doors: HighlightDoor[];
    buildings: HighlightBuilding[];
    structures: HighlightStructure[];
}

export function encodeReplay(p: ReplayParts): Uint8Array<ArrayBuffer> {
    const w = new ByteWriter(p.frames.length + p.bullets.length + p.map.length + (1 << 18));
    w.u32(REPLAY_MAGIC);
    w.u16(REPLAY_VERSION);
    const m = p.meta;
    w.str(m.gameId);
    w.str(m.mapName);
    w.u8(m.teamMode);
    w.f64(m.startedAt);
    w.f32(m.duration);
    w.u16(m.winningTeamId);
    w.u16(m.starId);
    w.block(p.map);

    w.u16(p.board.length);
    for (const b of p.board) {
        w.u16(b.id);
        w.str(b.name);
        w.u16(b.teamId);
        w.u16(b.groupId);
        w.u16(b.kills);
        w.u32(b.damage);
        w.u32(b.damageTaken);
        w.u32(b.timeAlive);
        w.u8(b.dead ? 1 : 0);
        w.u16(b.killedBy);
        w.str(b.killedWith);
        w.str(b.topWeapon);
        w.u16(b.longestKill);
        w.u32(b.shots);
        w.u32(Math.min(b.hits, b.shots));
    }

    w.u32(p.strings.length);
    for (const s of p.strings) w.str(s);
    w.u16(p.ids.length);
    for (let i = 0; i < p.ids.length; i++) {
        w.u16(p.ids[i]);
        w.u16(p.outfits[i]);
    }
    w.u32(p.frameCount);
    w.block(p.frames);
    w.u32(p.bulletCount);
    w.block(p.bullets);

    w.u32(p.explosions.length);
    for (const e of p.explosions) {
        w.f32(e.t);
        w.pos(e.x);
        w.pos(e.y);
        w.idx(e.type);
        w.u8(e.layer & 3);
    }
    w.u32(p.events.length);
    for (const e of p.events) {
        w.u32(e.frame);
        w.u16(e.killer < 0 ? NONE : e.killer);
        w.u16(e.victim);
        w.pos(e.x);
        w.pos(e.y);
        w.u8(e.layer & 3);
        w.idx(e.weapon);
    }
    w.u32(p.obstacles.length);
    for (const o of p.obstacles) {
        w.idx(o.type);
        w.pos(o.x);
        w.pos(o.y);
        w.u8((o.ori & 3) | ((o.layer & 3) << 2));
        w.f32(o.scale);
        w.f32(Number.isFinite(o.deadAt) ? o.deadAt : -1);
    }
    w.u32(p.doors.length);
    for (const d of p.doors) {
        w.u32(d.obstacle);
        w.f32(d.t);
        w.pos(d.x);
        w.pos(d.y);
        w.u8((d.ori & 3) | (d.open ? 4 : 0));
    }
    w.u32(p.buildings.length);
    for (const b of p.buildings) {
        w.idx(b.type);
        w.pos(b.x);
        w.pos(b.y);
        w.u8((b.ori & 3) | (b.ceilingDead ? 4 : 0) | ((b.layer & 3) << 3));
        w.f32(b.ceilingDeadAt !== undefined && Number.isFinite(b.ceilingDeadAt) ? b.ceilingDeadAt : -1);
    }
    w.u32(p.structures.length);
    for (const s of p.structures) {
        w.idx(s.type);
        w.pos(s.x);
        w.pos(s.y);
        w.u8(s.ori & 3);
    }
    return w.finish();
}

export function isReplayFile(bytes: Uint8Array) {
    return bytes.length >= 4 && new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) === REPLAY_MAGIC;
}

function readMeta(r: ByteReader): ReplayMeta {
    if (r.u32() !== REPLAY_MAGIC) throw new Error("Not a replay file");
    const version = r.u16();
    if (version > REPLAY_VERSION) throw new Error("This replay was made by a newer version of the game");
    return {
        gameId: r.str(),
        mapName: r.str(),
        teamMode: r.u8(),
        startedAt: r.f64(),
        duration: r.f32(),
        winningTeamId: r.u16(),
        starId: r.u16(),
    };
}

/** Just what a replay is (for lists), without reading all of it. */
export function readReplayMeta(bytes: Uint8Array): ReplayMeta {
    return readMeta(new ByteReader(bytes));
}

/** What a replay is and who was in it (the stats board), without reading the rest. */
export function readReplayHead(bytes: Uint8Array): { meta: ReplayMeta; board: SummaryPlayer[] } {
    const r = new ByteReader(bytes);
    const meta = readMeta(r);
    r.block();
    return { meta, board: readBoard(r) };
}

function readBoard(r: ByteReader) {
    const board: SummaryPlayer[] = [];
    for (let n = r.u16(); n > 0; n--) {
        board.push({
            id: r.u16(),
            name: r.str(),
            teamId: r.u16(),
            groupId: r.u16(),
            kills: r.u16(),
            damage: r.u32(),
            damageTaken: r.u32(),
            timeAlive: r.u32(),
            dead: !!r.u8(),
            killedBy: r.u16(),
            killedWith: r.str(),
            topWeapon: r.str(),
            longestKill: r.u16(),
            shots: r.u32(),
            hits: r.u32(),
        });
    }
    return board;
}

export function decodeReplay(bytes: Uint8Array): MatchReplay {
    const r = new ByteReader(bytes);
    const meta = readMeta(r);
    const map = r.block().slice();
    const board = readBoard(r);

    const strings: string[] = [];
    for (let n = r.u32(); n > 0; n--) strings.push(r.str());
    const ids: number[] = [];
    const outfits: number[] = [];
    for (let n = r.u16(); n > 0; n--) {
        ids.push(r.u16());
        outfits.push(r.u16());
    }

    const frameCount = r.u32();
    const fr = new ByteReader(r.block());
    const frames: HighlightEntry[][] = [];
    const props: HighlightProp[][] = [];
    const gas: Array<{ x: number; y: number; rad: number }> = [];
    for (let i = 0; i < frameCount; i++) {
        const list: HighlightEntry[] = [];
        for (let n = fr.u16(); n > 0; n--) {
            const idx = fr.u16();
            const x = fr.pos();
            const y = fr.pos();
            const dir = (fr.u8() / 255) * Math.PI * 2;
            const flags = fr.u8();
            const weapon = fr.idx();
            const helmet = fr.idx();
            const health = fr.u8();
            list.push({
                idx,
                x,
                y,
                dir,
                downed: !!(flags & 1),
                fired: !!(flags & 2),
                swung: !!(flags & 4),
                layer: (flags >> 3) & 3,
                bag: (flags >> 5) & 3,
                weapon,
                helmet,
                health,
            });
        }
        frames.push(list);
        const ps: HighlightProp[] = [];
        for (let n = fr.u8(); n > 0; n--) {
            ps.push({ type: fr.idx(), x: fr.pos(), y: fr.pos(), z: fr.u8() / 16, layer: fr.u8() });
        }
        props.push(ps);
        const g = { x: fr.pos(), y: fr.pos(), rad: fr.pos() };
        if (i % GAS_EVERY === 0) gas.push(g);
    }
    if (!gas.length) gas.push({ x: 0, y: 0, rad: 0 });

    const bulletCount = r.u32();
    const br = new ByteReader(r.block());
    const bullets = [];
    for (let i = 0; i < bulletCount; i++) {
        bullets.push({
            t: br.f32(),
            dur: br.u16() / 1000,
            x0: br.pos(),
            y0: br.pos(),
            x1: br.pos(),
            y1: br.pos(),
            type: br.idx(),
            layer: br.u8(),
        });
    }
    // (in the order they were fired, so the viewer can skip to the ones in the air)
    bullets.sort((a, b) => a.t - b.t);

    const explosions: HighlightExplosion[] = [];
    for (let n = r.u32(); n > 0; n--) {
        explosions.push({ t: r.f32(), x: r.pos(), y: r.pos(), type: r.idx(), layer: r.u8() });
    }
    const events: HighlightEvent[] = [];
    for (let n = r.u32(); n > 0; n--) {
        const frame = r.u32();
        const killer = r.u16();
        events.push({
            frame,
            killer: killer === NONE ? -1 : killer,
            victim: r.u16(),
            x: r.pos(),
            y: r.pos(),
            layer: r.u8(),
            weapon: r.idx(),
        });
    }
    const obstacles: HighlightObstacle[] = [];
    for (let n = r.u32(); n > 0; n--) {
        const type = r.idx();
        const x = r.pos();
        const y = r.pos();
        const bits = r.u8();
        const scale = r.f32();
        const dead = r.f32();
        obstacles.push({
            type,
            x,
            y,
            ori: bits & 3,
            layer: (bits >> 2) & 3,
            scale,
            deadAt: dead < 0 ? Infinity : dead,
        });
    }
    const doors: HighlightDoor[] = [];
    for (let n = r.u32(); n > 0; n--) {
        const obstacle = r.u32();
        const t = r.f32();
        const x = r.pos();
        const y = r.pos();
        const bits = r.u8();
        doors.push({ obstacle, t, x, y, ori: bits & 3, open: !!(bits & 4) });
    }
    const buildings: HighlightBuilding[] = [];
    for (let n = r.u32(); n > 0; n--) {
        const type = r.idx();
        const x = r.pos();
        const y = r.pos();
        const bits = r.u8();
        const deadAt = r.f32();
        buildings.push({
            type,
            x,
            y,
            ori: bits & 3,
            layer: (bits >> 3) & 3,
            ceilingDead: !!(bits & 4),
            ceilingDeadAt: deadAt < 0 ? undefined : deadAt,
        });
    }
    const structures: HighlightStructure[] = [];
    for (let n = r.u32(); n > 0; n--) {
        structures.push({ type: r.idx(), x: r.pos(), y: r.pos(), ori: r.u8() & 3 });
    }

    const clip: Highlight = {
        kind: HighlightKind.Match,
        starId: meta.starId,
        kills: board.find((b) => b.id === meta.starId)?.kills ?? 0,
        frameDt: REPLAY_FRAME_DT,
        ids,
        strings,
        outfits,
        frames,
        props,
        events,
        bullets,
        explosions,
        layer: 0,
        obstacles,
        doors,
        buildings,
        structures,
        gas,
        whole: true,
    };
    return { meta, map, board, clip };
}

const GZIP = [0x1f, 0x8b];

export function isGzip(bytes: Uint8Array) {
    return bytes.length > 2 && bytes[0] === GZIP[0] && bytes[1] === GZIP[1];
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
    const out = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(out).arrayBuffer());
}

/** gzips a replay (for saving and sending: they shrink to about a third) */
export function gzipReplay(bytes: Uint8Array) {
    return pipe(bytes, new CompressionStream("gzip"));
}

/** a replay file's bytes, gzipped or not */
export async function unzipReplay(bytes: Uint8Array) {
    return isGzip(bytes) ? pipe(bytes, new DecompressionStream("gzip")) : bytes;
}
