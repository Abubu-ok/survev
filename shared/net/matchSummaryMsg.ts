import type { AbstractMsg, BitStream } from "./net.ts";

/** One line of the end-of-match stats board. */
export interface SummaryPlayer {
    id: number;
    name: string;
    teamId: number;
    groupId: number;
    kills: number;
    damage: number;
    damageTaken: number;
    /** seconds */
    timeAlive: number;
    dead: boolean;
    /** who killed them (0: nobody, or themselves) */
    killedBy: number;
    /** what killed them ("" when it wasn't a weapon) */
    killedWith: string;
    /** the weapon they got the most kills with ("" for none) */
    topWeapon: string;
    /** how far away their furthest kill was */
    longestKill: number;
    /** bullets they fired, and how many hit someone on another side */
    shots: number;
    hits: number;
}

/** Where one player was at one moment of the highlight replay, and what they looked like. */
export interface HighlightEntry {
    /** index into Highlight.ids */
    idx: number;
    x: number;
    y: number;
    /** facing, radians */
    dir: number;
    downed: boolean;
    /** fired a gun since the previous frame */
    fired: boolean;
    /** swung a melee weapon since the previous frame */
    swung: boolean;
    /** as in the game: 0 above ground, 1 below (bunkers, under bridges), 2 and 3 the same but on stairs */
    layer: number;
    /** index into Highlight.strings: the weapon in hand, -1 for none */
    weapon: number;
    /** index into Highlight.strings: the helmet, -1 for none */
    helmet: number;
    /** backpack level, 0-3 */
    bag: number;
    /** 0-100 */
    health: number;
}

export interface HighlightEvent {
    frame: number;
    /** index into Highlight.ids, or -1 (no killer: gas, airstrike, ...) */
    killer: number;
    victim: number;
    x: number;
    y: number;
    layer: number;
    /** index into Highlight.strings: what did it, -1 if it wasn't a weapon */
    weapon: number;
}

/** A bullet's whole flight: from where it was fired to where it stopped (hit something, or ran out). */
export interface HighlightBullet {
    /** seconds from the start of the replay */
    t: number;
    /** seconds in the air */
    dur: number;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    /** index into Highlight.strings: the bullet type */
    type: number;
    layer: number;
}

export interface HighlightExplosion {
    /** seconds from the start of the replay */
    t: number;
    x: number;
    y: number;
    /** index into Highlight.strings: the explosion type */
    type: number;
    layer: number;
}

/** Something in the air or hanging about at one moment: a thrown grenade, or a puff of smoke. */
export interface HighlightProp {
    /** index into Highlight.strings: the throwable type, or -1 for smoke */
    type: number;
    x: number;
    y: number;
    /** a grenade's height off the ground, or a smoke puff's radius */
    z: number;
    layer: number;
}

/** An obstacle (tree, wall, crate, door...) around where the replay happens. */
export interface HighlightObstacle {
    /** index into Highlight.strings */
    type: number;
    x: number;
    y: number;
    ori: number;
    scale: number;
    layer: number;
    /** seconds from the start of the replay when it was destroyed: 0 if it already was, Infinity if never */
    deadAt: number;
}

/** A door opening or closing during the replay: where it is from then on. */
export interface HighlightDoor {
    /** index into Highlight.obstacles */
    obstacle: number;
    /** seconds from the start of the replay */
    t: number;
    x: number;
    y: number;
    ori: number;
    open: boolean;
}

/** A building around where the replay happens (its floors and roofs; the walls are obstacles). */
export interface HighlightBuilding {
    /** index into Highlight.strings */
    type: number;
    x: number;
    y: number;
    ori: number;
    layer: number;
    ceilingDead: boolean;
    /** a whole-match replay: when the roof came down (seconds from the start), if it did */
    ceilingDeadAt?: number;
}

/** A bunker or bridge around where the replay happens: where its stairs and lower level are. */
export interface HighlightStructure {
    /** index into Highlight.strings */
    type: number;
    x: number;
    y: number;
    ori: number;
}

/** frames between the safe zone positions in a replay */
export const GAS_EVERY = 20;

export enum HighlightKind {
    /** the match's biggest multi-kill */
    Match,
    /** our own biggest multi-kill */
    Mine,
    /** how we died */
    Death,
}

/** A short replay of one moment of the match, with enough to draw it like the game. */
export interface Highlight {
    kind: HighlightKind;
    /** who it's about (the camera follows them): the killer, or whoever died */
    starId: number;
    /** the star's kills in it (0 when it's about their death) */
    kills: number;
    /** seconds between frames */
    frameDt: number;
    /** player ids of everyone in the replay */
    ids: number[];
    /** every type name the replay refers to (weapons, helmets, outfits, bullets, map objects) */
    strings: string[];
    /** index into strings: each player's outfit, in the same order as ids */
    outfits: number[];
    frames: HighlightEntry[][];
    /** grenades and smoke in each frame (same frames as `frames`) */
    props: HighlightProp[][];
    events: HighlightEvent[];
    bullets: HighlightBullet[];
    explosions: HighlightExplosion[];
    /** the layer it happened on (0 above ground, 1 below) */
    layer: number;
    obstacles: HighlightObstacle[];
    doors: HighlightDoor[];
    buildings: HighlightBuilding[];
    structures: HighlightStructure[];
    /** the safe zone every GAS_EVERY frames (at least one) */
    gas: Array<{ x: number; y: number; rad: number }>;
    /** a whole match (see MatchReplay), not a clip of one moment */
    whole?: boolean;
}

/** Positions are sent to a thirtieth of a unit or so, which needs this much room. */
const POS_MAX = 2048;
/** times are sent in hundredths of a second */
const TIME_STEP = 100;
const NEVER = 65535;

/**
 * End of the match (or of our part in it): every player's stats, and short replays of the match's best moment, our
 * own best moment and how we died. Sent when we die or win, and again to everyone when the match ends (final), so
 * the board is complete. In between, those who already have a board get board-only updates as the match goes on.
 */
export class MatchSummaryMsg implements AbstractMsg {
    final = false;
    /** just the board, as it is now: keep the replays from before */
    boardOnly = false;
    /** the team that won (0 while the match is still going) */
    winningTeamId = 0;
    players: SummaryPlayer[] = [];
    clips: Highlight[] = [];

    serialize(s: BitStream) {
        s.writeUint8((this.final ? 1 : 0) | (this.boardOnly ? 2 : 0));
        s.writeUint16(this.winningTeamId);
        s.writeArray(this.players, 16, (p) => {
            s.writeUint16(p.id);
            s.writeString(p.name);
            s.writeUint16(p.teamId);
            s.writeUint16(p.groupId);
            s.writeUint8(Math.min(p.kills, 255));
            s.writeUint16(Math.min(Math.round(p.damage), 65535));
            s.writeUint16(Math.min(Math.round(p.damageTaken), 65535));
            s.writeUint16(Math.min(Math.round(p.timeAlive), 65535));
            s.writeUint8(p.dead ? 1 : 0);
            s.writeUint16(p.killedBy);
            s.writeString(p.killedWith, 64);
            s.writeString(p.topWeapon, 64);
            s.writeUint16(Math.min(Math.round(p.longestKill), 65535));
            s.writeUint16(Math.min(p.shots, 65535));
            s.writeUint16(Math.min(p.hits, p.shots, 65535));
        });
        s.writeArray(this.clips, 3, (h) => writeClip(s, h));
    }

    deserialize(s: BitStream) {
        const flags = s.readUint8();
        this.final = !!(flags & 1);
        this.boardOnly = !!(flags & 2);
        this.winningTeamId = s.readUint16();
        this.players = s.readArray(16, () => ({
            id: s.readUint16(),
            name: s.readString(),
            teamId: s.readUint16(),
            groupId: s.readUint16(),
            kills: s.readUint8(),
            damage: s.readUint16(),
            damageTaken: s.readUint16(),
            timeAlive: s.readUint16(),
            dead: !!s.readUint8(),
            killedBy: s.readUint16(),
            killedWith: s.readString(64),
            topWeapon: s.readString(64),
            longestKill: s.readUint16(),
            shots: s.readUint16(),
            hits: s.readUint16(),
        }));
        this.clips = s.readArray(3, () => readClip(s));
    }
}

function writeClip(s: BitStream, h: Highlight) {
    const pos = (v: number) => s.writeFloat(Math.min(Math.max(v, 0), POS_MAX), 0, POS_MAX, 16);
    const time = (t: number) => s.writeUint16(Math.min(Math.max(Math.round(t * TIME_STEP), 0), NEVER - 1));
    const idx8 = (i: number) => s.writeUint8(i < 0 || i > 254 ? 255 : i);
    s.writeUint8(h.kind);
    s.writeUint16(h.starId);
    s.writeUint8(Math.min(h.kills, 255));
    s.writeUint8(Math.round(h.frameDt * 100));
    s.writeArray(h.ids, 6, (id) => s.writeUint16(id));
    s.writeArray(h.strings, 11, (str) => s.writeString(str, 64));
    s.writeArray(h.outfits, 6, (o) => s.writeUint16(o));
    s.writeArray(h.frames, 10, (frame) => {
        s.writeArray(frame, 6, (e) => {
            s.writeUint8(e.idx);
            pos(e.x);
            pos(e.y);
            const turn = (((e.dir / (Math.PI * 2)) % 1) + 1) % 1;
            s.writeUint8(Math.round(turn * 255) % 256);
            s.writeUint8(
                (e.downed ? 1 : 0) | (e.fired ? 2 : 0) | (e.swung ? 4 : 0) | ((e.layer & 3) << 3)
                    | ((e.bag & 3) << 5),
            );
            idx8(e.weapon);
            idx8(e.helmet);
            s.writeUint8(Math.min(Math.max(Math.round(e.health), 0), 255));
        });
    });
    s.writeArray(h.props, 10, (frame) => {
        s.writeArray(frame, 8, (p) => {
            s.writeUint16(p.type < 0 ? 65535 : p.type);
            pos(p.x);
            pos(p.y);
            s.writeFloat(Math.min(Math.max(p.z, 0), 16), 0, 16, 8);
            s.writeBits(p.layer & 3, 2);
        });
    });
    s.writeArray(h.events, 6, (e) => {
        s.writeUint16(e.frame);
        s.writeUint8(e.killer < 0 ? 255 : e.killer);
        s.writeUint8(e.victim);
        pos(e.x);
        pos(e.y);
        s.writeBits(e.layer & 3, 2);
        s.writeUint16(e.weapon < 0 ? 65535 : e.weapon);
    });
    s.writeArray(h.bullets, 12, (b) => {
        time(b.t);
        time(b.dur);
        pos(b.x0);
        pos(b.y0);
        pos(b.x1);
        pos(b.y1);
        s.writeUint16(b.type);
        s.writeBits(b.layer & 3, 2);
    });
    s.writeArray(h.explosions, 9, (e) => {
        time(e.t);
        pos(e.x);
        pos(e.y);
        s.writeUint16(e.type);
        s.writeBits(e.layer & 3, 2);
    });
    s.writeUint8(h.layer);
    s.writeArray(h.obstacles, 12, (o) => {
        s.writeUint16(o.type);
        pos(o.x);
        pos(o.y);
        s.writeBits(o.ori & 3, 2);
        s.writeBits(o.layer & 3, 2);
        s.writeFloat(Math.min(Math.max(o.scale, 0), 4), 0, 4, 10);
        if (Number.isFinite(o.deadAt)) time(o.deadAt);
        else s.writeUint16(NEVER);
    });
    s.writeArray(h.doors, 10, (d) => {
        s.writeUint16(d.obstacle);
        time(d.t);
        pos(d.x);
        pos(d.y);
        s.writeBits((d.ori & 3) | (d.open ? 4 : 0), 3);
    });
    s.writeArray(h.buildings, 10, (b) => {
        s.writeUint16(b.type);
        pos(b.x);
        pos(b.y);
        s.writeUint8((b.ori & 3) | (b.ceilingDead ? 4 : 0) | ((b.layer & 3) << 3));
    });
    s.writeArray(h.structures, 8, (b) => {
        s.writeUint16(b.type);
        pos(b.x);
        pos(b.y);
        s.writeBits(b.ori & 3, 2);
    });
    s.writeArray(h.gas, 8, (g) => {
        pos(g.x);
        pos(g.y);
        pos(g.rad);
    });
}

function readClip(s: BitStream): Highlight {
    const pos = () => s.readFloat(0, POS_MAX, 16);
    const time = () => s.readUint16() / TIME_STEP;
    const idx8 = () => {
        const i = s.readUint8();
        return i === 255 ? -1 : i;
    };
    const kind = s.readUint8() as HighlightKind;
    const starId = s.readUint16();
    const kills = s.readUint8();
    const frameDt = s.readUint8() / 100;
    const ids = s.readArray(6, () => s.readUint16());
    const strings = s.readArray(11, () => s.readString(64));
    const outfits = s.readArray(6, () => s.readUint16());
    const frames = s.readArray(10, () =>
        s.readArray(6, () => {
            const idx = s.readUint8();
            const x = pos();
            const y = pos();
            const dir = (s.readUint8() / 255) * Math.PI * 2;
            const flags = s.readUint8();
            const weapon = idx8();
            const helmet = idx8();
            const health = s.readUint8();
            return {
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
            };
        }));
    const props = s.readArray(10, () =>
        s.readArray(8, () => {
            const type = s.readUint16();
            return {
                type: type === 65535 ? -1 : type,
                x: pos(),
                y: pos(),
                z: s.readFloat(0, 16, 8),
                layer: s.readBits(2),
            };
        }));
    const events = s.readArray(6, () => {
        const frame = s.readUint16();
        const killer = s.readUint8();
        const victim = s.readUint8();
        const x = pos();
        const y = pos();
        const layer = s.readBits(2);
        const weapon = s.readUint16();
        return {
            frame,
            killer: killer === 255 ? -1 : killer,
            victim,
            x,
            y,
            layer,
            weapon: weapon === 65535 ? -1 : weapon,
        };
    });
    const bullets = s.readArray(12, () => ({
        t: time(),
        dur: time(),
        x0: pos(),
        y0: pos(),
        x1: pos(),
        y1: pos(),
        type: s.readUint16(),
        layer: s.readBits(2),
    }));
    const explosions = s.readArray(9, () => ({
        t: time(),
        x: pos(),
        y: pos(),
        type: s.readUint16(),
        layer: s.readBits(2),
    }));
    const layer = s.readUint8();
    const obstacles = s.readArray(12, () => {
        const type = s.readUint16();
        const x = pos();
        const y = pos();
        const ori = s.readBits(2);
        const layer = s.readBits(2);
        const scale = s.readFloat(0, 4, 10);
        const dead = s.readUint16();
        return { type, x, y, ori, layer, scale, deadAt: dead === NEVER ? Infinity : dead / TIME_STEP };
    });
    const doors = s.readArray(10, () => {
        const obstacle = s.readUint16();
        const t = time();
        const x = pos();
        const y = pos();
        const bits = s.readBits(3);
        return { obstacle, t, x, y, ori: bits & 3, open: !!(bits & 4) };
    });
    const buildings = s.readArray(10, () => {
        const type = s.readUint16();
        const x = pos();
        const y = pos();
        const bits = s.readUint8();
        return { type, x, y, ori: bits & 3, layer: (bits >> 3) & 3, ceilingDead: !!(bits & 4) };
    });
    const structures = s.readArray(8, () => ({ type: s.readUint16(), x: pos(), y: pos(), ori: s.readBits(2) }));
    const gas = s.readArray(8, () => ({ x: pos(), y: pos(), rad: pos() }));
    return {
        kind,
        starId,
        kills,
        frameDt,
        ids,
        strings,
        outfits,
        frames,
        props,
        events,
        bullets,
        explosions,
        layer,
        obstacles,
        doors,
        buildings,
        structures,
        gas,
    };
}
