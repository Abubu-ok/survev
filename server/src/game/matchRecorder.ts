import * as net from "../../../shared/net/net.ts";
import { v2 } from "../../../shared/utils/v2.ts";
import type { Game } from "./game.ts";
import type { Player } from "./objects/player.ts";
import { NoOpSocket } from "./socket.ts";

/** seconds between replay frames */
const FRAME_DT = 0.1;
/** how much of the match is kept, to cut a replay from */
const KEEP = 16;
/** kills by one player this close together count as one moment */
const STREAK = 12;
/** a replay starts this long before the first kill of the moment... */
const LEAD_IN = 3;
/** ...and runs on this long after the last */
const FOLLOW = 2;
/** most players shown in a replay (the ones who come closest to the star) */
const MAX_IN_REPLAY = 24;
/** how close someone has to come to the star to be in it */
const NEAR = 40;

interface Frame {
    t: number;
    ids: number[];
    xs: number[];
    ys: number[];
    dirs: number[];
    flags: number[];
}

interface KillRecord {
    t: number;
    killerId: number;
    victimId: number;
    x: number;
    y: number;
}

interface Moment {
    score: number;
    killerId: number;
    kills: number;
    start: number;
    end: number;
}

/**
 * Keeps the last few seconds of where everyone was, who fired and who killed whom, to make the end-of-match stats
 * board and a short replay of the best moment: the match's biggest multi-kill (several kills by one player within
 * a few seconds; a tie goes to the later one).
 */
export class MatchRecorder {
    time = 0;
    ticker = 0;
    frames: Frame[] = [];
    kills: KillRecord[] = [];
    firedSince = new Set<number>();
    swungSince = new Set<number>();
    best?: Moment;
    /** the best moment so far, still recording its last couple of seconds */
    pending?: Moment;
    highlight?: net.Highlight;
    sentFinal = false;
    /** when to send everyone the final board (a moment after the match ends, so the last kill's replay has an end) */
    finalAt?: number;

    constructor(readonly game: Game) {}

    update(dt: number) {
        this.time += dt;
        this.ticker -= dt;
        if (this.ticker <= 0) {
            this.ticker += FRAME_DT;
            this.sample();
        }
        if (this.pending && this.time >= this.pending.end) this.capture();
        if (this.finalAt !== undefined && this.time >= this.finalAt) this.sendFinal();
    }

    /** The match just ended: the final board goes out shortly. */
    matchEnded() {
        this.finalAt ??= this.time + 1.2;
    }

    sample() {
        const f: Frame = { t: this.time, ids: [], xs: [], ys: [], dirs: [], flags: [] };
        for (const p of this.game.playerBarn.livingPlayers) {
            f.ids.push(p.__id);
            f.xs.push(p.pos.x);
            f.ys.push(p.pos.y);
            f.dirs.push(Math.atan2(p.dir.y, p.dir.x));
            f.flags.push(
                (p.downed ? 1 : 0) | (this.firedSince.has(p.__id) ? 2 : 0) | (this.swungSince.has(p.__id) ? 4 : 0),
            );
        }
        this.firedSince.clear();
        this.swungSince.clear();
        this.frames.push(f);
        while (this.frames.length && this.frames[0].t < this.time - KEEP) this.frames.shift();
    }

    onShot(p: Player) {
        this.firedSince.add(p.__id);
    }

    onSwing(p: Player) {
        this.swungSince.add(p.__id);
    }

    onKill(killer: Player | undefined, victim: Player) {
        const own = !!killer && killer !== victim && killer.teamId !== victim.teamId;
        this.kills.push({
            t: this.time,
            killerId: own ? killer!.__id : 0,
            victimId: victim.__id,
            x: victim.pos.x,
            y: victim.pos.y,
        });
        while (this.kills.length && this.kills[0].t < this.time - KEEP - STREAK) this.kills.shift();
        if (!own) return;

        const streak = this.kills.filter((k) => k.killerId === killer!.__id && k.t > this.time - STREAK);
        // more kills is better; at equal kills, faster is better
        const span = this.time - streak[0].t;
        const score = streak.length * 100 - span;
        const top = Math.max(this.best?.score ?? -Infinity, this.pending?.score ?? -Infinity);
        if (score <= top) return;
        this.pending = {
            score,
            killerId: killer!.__id,
            kills: streak.length,
            start: Math.max(streak[0].t - LEAD_IN, this.time - KEEP + 0.5),
            end: this.time + FOLLOW,
        };
    }

    /** Cuts the replay of the pending moment out of what's been recorded. */
    capture() {
        const m = this.pending;
        this.pending = undefined;
        if (!m) return;
        const frames = this.frames.filter((f) => f.t >= m.start && f.t <= m.end);
        if (!frames.length) return;

        // who's in it: the star, and whoever came closest to them
        const closest = new Map<number, number>([[m.killerId, 0]]);
        for (const f of frames) {
            const i = f.ids.indexOf(m.killerId);
            if (i < 0) continue;
            const star = v2.create(f.xs[i], f.ys[i]);
            for (let j = 0; j < f.ids.length; j++) {
                const d = v2.distance(star, v2.create(f.xs[j], f.ys[j]));
                if (d > NEAR) continue;
                const was = closest.get(f.ids[j]);
                if (was === undefined || d < was) closest.set(f.ids[j], d);
            }
        }
        const ids = [...closest.entries()].sort((a, b) => a[1] - b[1]).slice(0, MAX_IN_REPLAY).map(([id]) => id);
        const index = new Map(ids.map((id, i) => [id, i]));

        const out: net.HighlightEntry[][] = frames.map((f) => {
            const list: net.HighlightEntry[] = [];
            for (let j = 0; j < f.ids.length; j++) {
                const idx = index.get(f.ids[j]);
                if (idx === undefined) continue;
                list.push({
                    idx,
                    x: f.xs[j],
                    y: f.ys[j],
                    dir: f.dirs[j],
                    downed: !!(f.flags[j] & 1),
                    fired: !!(f.flags[j] & 2),
                    swung: !!(f.flags[j] & 4),
                });
            }
            return list;
        });
        const events: net.HighlightEvent[] = [];
        for (const k of this.kills) {
            if (k.t < m.start || k.t > m.end) continue;
            const victim = index.get(k.victimId);
            if (victim === undefined) continue;
            const frame = Math.max(0, frames.findIndex((f) => f.t >= k.t));
            events.push({ frame, killer: index.get(k.killerId) ?? -1, victim, x: k.x, y: k.y });
        }
        this.best = m;
        this.highlight = { killerId: m.killerId, kills: m.kills, frameDt: FRAME_DT, ids, frames: out, events };
    }

    makeMsg(final: boolean): net.MatchSummaryMsg {
        // a moment still recording its last seconds: cut it now with what we have
        if (final && this.pending) {
            this.pending.end = this.time;
            this.capture();
        }
        const msg = new net.MatchSummaryMsg();
        msg.final = final;
        msg.players = this.game.playerBarn.players.map((p) => ({
            id: p.__id,
            name: p.name,
            teamId: p.teamId,
            groupId: p.groupId,
            kills: p.kills,
            damage: p.damageDealt,
            timeAlive: p.timeAlive,
            dead: p.dead,
        }));
        msg.highlight = this.highlight;
        return msg;
    }

    /** Sends the board (and replay) to one player and whoever is spectating them. */
    sendTo(player: Player) {
        const clients = [player.client, ...player.spectators];
        if (clients.every((c) => c.socket instanceof NoOpSocket)) return;
        // (the final board goes to everyone a moment after the match ends, see matchEnded)
        const data = this.serialize(this.makeMsg(false));
        for (const c of clients) if (!(c.socket instanceof NoOpSocket)) c.sendData(data);
    }

    /** The match is over: the full board to everyone still connected. */
    sendFinal() {
        if (this.sentFinal) return;
        this.sentFinal = true;
        const people = this.game.clientBarn.clients.filter((c) => !(c.socket instanceof NoOpSocket) && !c.socket.closed());
        if (!people.length) return;
        const data = this.serialize(this.makeMsg(true));
        for (const c of people) c.sendData(data);
    }

    serialize(msg: net.MatchSummaryMsg) {
        const stream = new net.MsgStream(new ArrayBuffer(1 << 18));
        stream.serializeMsg(net.MsgType.MatchSummary, msg);
        return stream.getBuffer();
    }
}
