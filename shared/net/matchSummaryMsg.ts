import type { AbstractMsg, BitStream } from "./net.ts";

/** One line of the end-of-match stats board. */
export interface SummaryPlayer {
    id: number;
    name: string;
    teamId: number;
    groupId: number;
    kills: number;
    damage: number;
    /** seconds */
    timeAlive: number;
    dead: boolean;
}

/** Where one player was at one moment of the highlight replay. */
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
}

export interface HighlightEvent {
    frame: number;
    /** index into Highlight.ids, or -1 (no killer: gas, airstrike, ...) */
    killer: number;
    victim: number;
    x: number;
    y: number;
}

/** A short top-down replay of the match's best moment (the biggest multi-kill). */
export interface Highlight {
    killerId: number;
    kills: number;
    /** seconds between frames */
    frameDt: number;
    /** player ids of everyone in the replay */
    ids: number[];
    frames: HighlightEntry[][];
    events: HighlightEvent[];
}

/** Positions are sent to a tenth of a unit, which needs this much room. */
const POS_MAX = 2048;

/**
 * End of the match (or of our part in it): every player's kills and damage, and a short replay of the best moment.
 * Sent when we die or win, and again to everyone when the match ends (final), so the board is complete.
 */
export class MatchSummaryMsg implements AbstractMsg {
    final = false;
    players: SummaryPlayer[] = [];
    highlight?: Highlight;

    serialize(s: BitStream) {
        const pos = (v: number) => s.writeFloat(Math.min(Math.max(v, 0), POS_MAX), 0, POS_MAX, 16);
        s.writeUint8(this.final ? 1 : 0);
        s.writeArray(this.players, 10, (p) => {
            s.writeUint16(p.id);
            s.writeString(p.name);
            s.writeUint16(p.teamId);
            s.writeUint16(p.groupId);
            s.writeUint8(Math.min(p.kills, 255));
            s.writeUint16(Math.min(Math.round(p.damage), 65535));
            s.writeUint16(Math.min(Math.round(p.timeAlive), 65535));
            s.writeUint8(p.dead ? 1 : 0);
        });
        const h = this.highlight;
        s.writeUint8(h ? 1 : 0);
        if (!h) return;
        s.writeUint16(h.killerId);
        s.writeUint8(Math.min(h.kills, 255));
        s.writeUint8(Math.round(h.frameDt * 100));
        s.writeArray(h.ids, 6, (id) => s.writeUint16(id));
        s.writeArray(h.frames, 9, (frame) => {
            s.writeArray(frame, 6, (e) => {
                s.writeUint8(e.idx);
                pos(e.x);
                pos(e.y);
                const turn = (((e.dir / (Math.PI * 2)) % 1) + 1) % 1;
                s.writeUint8(Math.round(turn * 255));
                s.writeUint8((e.downed ? 1 : 0) | (e.fired ? 2 : 0) | (e.swung ? 4 : 0));
            });
        });
        s.writeArray(h.events, 6, (e) => {
            s.writeUint16(e.frame);
            s.writeUint8(e.killer < 0 ? 255 : e.killer);
            s.writeUint8(e.victim);
            pos(e.x);
            pos(e.y);
        });
    }

    deserialize(s: BitStream) {
        const pos = () => s.readFloat(0, POS_MAX, 16);
        this.final = !!s.readUint8();
        this.players = s.readArray(10, () => ({
            id: s.readUint16(),
            name: s.readString(),
            teamId: s.readUint16(),
            groupId: s.readUint16(),
            kills: s.readUint8(),
            damage: s.readUint16(),
            timeAlive: s.readUint16(),
            dead: !!s.readUint8(),
        }));
        if (!s.readUint8()) {
            this.highlight = undefined;
            return;
        }
        const killerId = s.readUint16();
        const kills = s.readUint8();
        const frameDt = s.readUint8() / 100;
        const ids = s.readArray(6, () => s.readUint16());
        const frames = s.readArray(9, () =>
            s.readArray(6, () => {
                const idx = s.readUint8();
                const x = pos();
                const y = pos();
                const dir = (s.readUint8() / 255) * Math.PI * 2;
                const flags = s.readUint8();
                return { idx, x, y, dir, downed: !!(flags & 1), fired: !!(flags & 2), swung: !!(flags & 4) };
            })
        );
        const events = s.readArray(6, () => {
            const frame = s.readUint16();
            const killer = s.readUint8();
            const victim = s.readUint8();
            return { frame, killer: killer === 255 ? -1 : killer, victim, x: pos(), y: pos() };
        });
        this.highlight = { killerId, kills, frameDt, ids, frames, events };
    }
}
