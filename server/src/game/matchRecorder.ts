import * as net from "../../../shared/net/net.ts";
import { ObjectType } from "../../../shared/net/objectSerializeFns.ts";
import { collider } from "../../../shared/utils/collider.ts";
import { v2 } from "../../../shared/utils/v2.ts";
import type { Game } from "./game.ts";
import type { Bullet } from "./objects/bullet.ts";
import type { Obstacle } from "./objects/obstacle.ts";
import type { Player } from "./objects/player.ts";
import { NoOpSocket } from "./socket.ts";

/** seconds between replay frames (played back smoothly in between) */
const FRAME_DT = 0.05;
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
/** how far around the star's path the scene (map objects, bullets, explosions) reaches */
const SCENE_PAD = 45;
/** most bullets / obstacles kept in a replay */
const MAX_BULLETS = 4000;
const MAX_OBSTACLES = 4000;

interface Frame {
    t: number;
    ids: number[];
    xs: number[];
    ys: number[];
    dirs: number[];
    /** downed 1, fired 2, swung 4, layer 8, backpack level << 4 */
    flags: number[];
    weapons: string[];
    helmets: string[];
    health: number[];
    /** grenades in the air and smoke: type ("" for smoke), position, height or radius, layer */
    props: Array<{ type: string; x: number; y: number; z: number; layer: number }>;
}

interface BulletRecord {
    t0: number;
    t1: number;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    type: string;
    layer: number;
}

interface ExplosionRecord {
    t: number;
    x: number;
    y: number;
    type: string;
    layer: number;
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
    bullets: BulletRecord[] = [];
    explosions: ExplosionRecord[] = [];
    /** obstacle id -> when it was destroyed (recently) */
    obstacleDeaths = new Map<number, number>();
    /** player id -> outfit, as last seen */
    outfits = new Map<number, string>();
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
        const f: Frame = {
            t: this.time,
            ids: [],
            xs: [],
            ys: [],
            dirs: [],
            flags: [],
            weapons: [],
            helmets: [],
            health: [],
            props: [],
        };
        for (const p of this.game.projectileBarn.projectiles) {
            if (p.destroyed || p.dead) continue;
            f.props.push({ type: p.type, x: p.pos.x, y: p.pos.y, z: p.posZ, layer: p.layer });
        }
        for (const s of this.game.smokeBarn.smokes) {
            if (s.destroyed) continue;
            f.props.push({ type: "", x: s.pos.x, y: s.pos.y, z: s.rad, layer: s.layer });
        }
        for (const p of this.game.playerBarn.livingPlayers) {
            const bag = Math.min(Number(/\d+$/.exec(p.backpack)?.[0] ?? 0) || 0, 3);
            f.ids.push(p.__id);
            f.xs.push(p.pos.x);
            f.ys.push(p.pos.y);
            f.dirs.push(Math.atan2(p.dir.y, p.dir.x));
            f.flags.push(
                (p.downed ? 1 : 0) | (this.firedSince.has(p.__id) ? 2 : 0) | (this.swungSince.has(p.__id) ? 4 : 0)
                    | (p.layer & 1 ? 8 : 0) | (bag << 4),
            );
            f.weapons.push(p.activeWeapon);
            f.helmets.push(p.helmet);
            f.health.push(p.health);
            this.outfits.set(p.__id, p.outfit);
        }
        this.firedSince.clear();
        this.swungSince.clear();
        this.frames.push(f);
        const old = this.time - KEEP;
        while (this.frames.length && this.frames[0].t < old) this.frames.shift();
        while (this.bullets.length && this.bullets[0].t1 < old) this.bullets.shift();
        while (this.explosions.length && this.explosions[0].t < old) this.explosions.shift();
        if (this.obstacleDeaths.size > 256) {
            for (const [id, t] of this.obstacleDeaths) if (t < old) this.obstacleDeaths.delete(id);
        }
    }

    /** A bullet stopped (hit something or ran its course): its whole flight goes in the record. */
    onBulletEnd(b: Bullet) {
        const dur = b.speed > 0 ? b.distanceTraveled / b.speed : 0;
        this.bullets.push({
            t0: this.time - dur,
            t1: this.time,
            x0: b.startPos.x,
            y0: b.startPos.y,
            x1: b.pos.x,
            y1: b.pos.y,
            type: b.bulletType,
            layer: b.layer,
        });
    }

    onExplosion(type: string, pos: { x: number; y: number }, layer: number) {
        this.explosions.push({ t: this.time, x: pos.x, y: pos.y, type, layer });
    }

    onObstacleKill(o: Obstacle) {
        this.obstacleDeaths.set(o.__id, this.time);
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

        // every name the replay refers to goes in one table; gear first so it fits the per-frame bytes
        const strings: string[] = [];
        const stringIdx = new Map<string, number>();
        const str = (name: string) => {
            if (!name) return -1;
            let i = stringIdx.get(name);
            if (i === undefined) {
                i = strings.length;
                strings.push(name);
                stringIdx.set(name, i);
            }
            return i;
        };
        const outfits = ids.map((id) => Math.max(str(this.outfits.get(id) ?? "outfitBase"), 0));

        // the star's path (and where people fell), to frame the scene around
        let min = v2.create(Infinity, Infinity);
        let max = v2.create(-Infinity, -Infinity);
        let layer = -1;
        const firstKill = this.kills.find((k) => k.t >= m.start && k.killerId === m.killerId);
        const out: net.HighlightEntry[][] = frames.map((f) => {
            const list: net.HighlightEntry[] = [];
            for (let j = 0; j < f.ids.length; j++) {
                const idx = index.get(f.ids[j]);
                if (idx === undefined) continue;
                const flags = f.flags[j];
                if (f.ids[j] === m.killerId) {
                    min = v2.minElems(min, v2.create(f.xs[j], f.ys[j]));
                    max = v2.maxElems(max, v2.create(f.xs[j], f.ys[j]));
                    // the layer the star was on at their first kill is the one the scene shows
                    if (layer < 0 || (firstKill && f.t <= firstKill.t)) layer = flags & 8 ? 1 : 0;
                }
                list.push({
                    idx,
                    x: f.xs[j],
                    y: f.ys[j],
                    dir: f.dirs[j],
                    downed: !!(flags & 1),
                    fired: !!(flags & 2),
                    swung: !!(flags & 4),
                    layer: flags & 8 ? 1 : 0,
                    bag: (flags >> 4) & 3,
                    weapon: str(f.weapons[j]),
                    helmet: str(f.helmets[j]),
                    health: f.health[j],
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
            min = v2.minElems(min, v2.create(k.x, k.y));
            max = v2.maxElems(max, v2.create(k.x, k.y));
        }
        if (!Number.isFinite(min.x)) {
            min = v2.create(0, 0);
            max = v2.create(0, 0);
        }
        layer = Math.max(layer, 0);
        min = v2.sub(min, v2.create(SCENE_PAD, SCENE_PAD));
        max = v2.add(max, v2.create(SCENE_PAD, SCENE_PAD));
        const inScene = (x: number, y: number) => x >= min.x && x <= max.x && y >= min.y && y <= max.y;
        const t0 = frames[0].t;

        const props: net.HighlightProp[][] = frames.map((f) =>
            f.props
                .filter((p) => (p.layer & 1) === layer && inScene(p.x, p.y))
                .slice(0, 255)
                .map((p) => ({ type: p.type ? str(p.type) : -1, x: p.x, y: p.y, z: p.z }))
        );

        const bullets: net.HighlightBullet[] = [];
        for (const b of this.bullets) {
            if (bullets.length >= MAX_BULLETS) break;
            if (b.t1 < t0 || b.t0 > m.end || (b.layer & 1) !== layer) continue;
            if (!inScene(b.x0, b.y0) && !inScene(b.x1, b.y1)) continue;
            bullets.push({
                t: b.t0 - t0,
                dur: b.t1 - b.t0,
                x0: b.x0,
                y0: b.y0,
                x1: b.x1,
                y1: b.y1,
                type: str(b.type),
            });
        }
        const explosions: net.HighlightExplosion[] = [];
        for (const e of this.explosions) {
            if (e.t < t0 || e.t > m.end || (e.layer & 1) !== layer || !inScene(e.x, e.y)) continue;
            explosions.push({ t: e.t - t0, x: e.x, y: e.y, type: str(e.type) });
        }

        // the map around it, as it was: what got destroyed during it goes at the moment it did
        const obstacles: net.HighlightObstacle[] = [];
        const buildings: net.HighlightBuilding[] = [];
        const objs = this.game.grid.intersectCollider(collider.createAabb(min, max));
        for (const o of objs) {
            if (o.__type === ObjectType.Obstacle) {
                if (o.layer !== layer || obstacles.length >= MAX_OBSTACLES) continue;
                let deadAt = Infinity;
                if (o.dead) {
                    const at = this.obstacleDeaths.get(o.__id);
                    // destroyed during the replay: then; before it: from the start
                    deadAt = at !== undefined && at >= t0 ? at - t0 : 0;
                }
                obstacles.push({ type: str(o.type), x: o.pos.x, y: o.pos.y, ori: o.ori, scale: o.scale, deadAt });
            } else if (o.__type === ObjectType.Building) {
                if (o.layer !== layer) continue;
                buildings.push({ type: str(o.type), x: o.pos.x, y: o.pos.y, ori: o.ori, ceilingDead: o.ceilingDead });
            }
        }
        const gas = this.game.gas;

        this.best = m;
        this.highlight = {
            killerId: m.killerId,
            kills: m.kills,
            frameDt: FRAME_DT,
            ids,
            strings,
            outfits,
            frames: out,
            props,
            events,
            bullets,
            explosions,
            layer,
            obstacles,
            buildings,
            gas: { x: gas.currentPos.x, y: gas.currentPos.y, rad: gas.currentRad },
        };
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
        const stream = new net.MsgStream(new ArrayBuffer(1 << 20));
        stream.serializeMsg(net.MsgType.MatchSummary, msg);
        return stream.getBuffer();
    }
}
