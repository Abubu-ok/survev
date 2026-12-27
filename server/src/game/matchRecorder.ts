import { GameConfig } from "../../../shared/gameConfig.ts";
import * as net from "../../../shared/net/net.ts";
import { ObjectType } from "../../../shared/net/objectSerializeFns.ts";
import { collider } from "../../../shared/utils/collider.ts";
import { v2, type Vec2 } from "../../../shared/utils/v2.ts";
import type { Client } from "./client.ts";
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
/** how you died: this long before it, and a moment after */
const DEATH_LEAD_IN = 6;
const DEATH_FOLLOW = 1.2;
/** someone gets their board this long after their match ends, so the replay of their death is in it */
const SEND_DELAY = 1.3;
/** how often those who have a board get it brought up to date, if anything on it changed */
const LIVE_EVERY = 2;
/** most players shown in a replay (the ones who come closest to the star) */
const MAX_IN_REPLAY = 24;
/** how close someone has to come to the star to be in it */
const NEAR = 40;
/** victims further off than that are still in it, up to this far */
const FAR = 200;
/** how far around the star's path the scene (map objects, bullets, explosions) reaches */
const SCENE_PAD = 45;
/** most bullets / obstacles kept in a replay */
const MAX_BULLETS = 4000;
const MAX_OBSTACLES = 4000;
const MAX_DOORS = 1000;

interface Frame {
    t: number;
    ids: number[];
    xs: number[];
    ys: number[];
    dirs: number[];
    /** downed 1, fired 2, swung 4, layer (0-3) << 3, backpack level << 5 */
    flags: number[];
    weapons: string[];
    helmets: string[];
    health: number[];
    /** grenades in the air and smoke: type ("" for smoke), position, height or radius, layer */
    props: Array<{ type: string; x: number; y: number; z: number; layer: number }>;
    gas: { x: number; y: number; rad: number };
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
    layer: number;
    weapon: string;
}

interface DoorState {
    x: number;
    y: number;
    ori: number;
}

/** Everything one door did: how it was at first, then each time it opened or closed. */
interface DoorRecord {
    first: DoorState;
    moves: Array<DoorState & { t: number; open: boolean }>;
}

interface Moment {
    score: number;
    /** who the replay follows */
    starId: number;
    /** someone who has to be in it however far off they were (who killed them) */
    otherId: number;
    kills: number;
    start: number;
    end: number;
}

/** A moment cut out of the recording. The map around it is filled in when it's first sent (see addScene). */
interface Clip {
    moment: Moment;
    /** when its first frame was */
    t0: number;
    data: Omit<net.Highlight, "kind">;
    min: Vec2;
    max: Vec2;
    /** roofs that were gone by then */
    deadRoofs: Set<number>;
    /** whether any of it happened below ground (only then is the map down there sent too) */
    below: boolean;
    hasScene: boolean;
}

/** The best or last moment of one kind: still recording its last seconds (pending), then cut. */
interface Slot {
    pending?: Moment;
    clip?: Clip;
}

/** What's counted for the stats board besides what players keep themselves. */
interface Tally {
    weapons: Map<string, number>;
    longestKill: number;
    killedWith: string;
    /** bullets fired from guns (each pellet counts), and how many of them hit someone on another side */
    shots: number;
    hits: number;
}

/** Every name a replay refers to goes in one table: returns the index of `name` in it, adding it if it's new. */
function stringTable(strings: string[]) {
    const index = new Map(strings.map((s, i) => [s, i]));
    return (name: string) => {
        if (!name) return -1;
        let i = index.get(name);
        if (i === undefined) {
            i = strings.length;
            strings.push(name);
            index.set(name, i);
        }
        return i;
    };
}

/**
 * Keeps the last few seconds of where everyone was, who fired and who killed whom, to make the end-of-match stats
 * board and short replays: the match's biggest multi-kill (several kills by one player within a few seconds; a tie
 * goes to the later one), and for each person their own biggest one and how they died.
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
    /** obstacle id -> when it was destroyed */
    obstacleDeaths = new Map<number, number>();
    /** door id -> what it did */
    doors = new Map<number, DoorRecord>();
    /** player id -> outfit, as last seen */
    outfits = new Map<number, string>();
    /** the match's best moment */
    best: Slot = {};
    /** each person's own best moment and last death (by connection: it stays theirs if they take over a bot) */
    mine = new Map<Client, { best: Slot; death: Slot }>();
    tallies = new Map<number, Tally>();
    /** boards to send once their time comes */
    outbox: Array<{ at: number; clients: Client[] }> = [];
    /** those who have a board, and what was on it (see boardKey), so it can be kept up to date */
    watchers = new Map<Client, string>();
    liveTicker = LIVE_EVERY;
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
        this.cutDue(this.time);
        while (this.outbox.length && this.outbox[0].at <= this.time) {
            for (const c of this.outbox.shift()!.clients) this.send(c, false);
        }
        if (this.finalAt !== undefined && this.time >= this.finalAt) this.sendFinal();
        this.liveTicker -= dt;
        if (this.liveTicker <= 0) {
            this.liveTicker = LIVE_EVERY;
            this.sendLive();
        }
    }

    /** Brings the boards already sent up to date (who's died since, kills, damage), without the replays. */
    sendLive() {
        if (this.sentFinal || !this.watchers.size) return;
        const players = this.boardPlayers();
        const key = this.boardKey(players);
        let data: Uint8Array<ArrayBuffer> | undefined;
        for (const [client, sent] of this.watchers) {
            if (client.socket.closed()) {
                this.watchers.delete(client);
                continue;
            }
            if (sent === key) continue;
            if (!data) {
                const msg = new net.MatchSummaryMsg();
                msg.boardOnly = true;
                msg.winningTeamId = this.game.winningTeamId || 0;
                msg.players = players;
                data = this.serialize(msg);
            }
            client.sendData(data);
            this.watchers.set(client, key);
        }
    }

    /** what on the board can change, besides the time of those still alive (the client counts that up itself) */
    boardKey(players: net.SummaryPlayer[]) {
        return `${this.game.winningTeamId}|${
            players.map((p) =>
                `${p.id},${+p.dead},${p.kills},${Math.round(p.damage)},${
                    Math.round(p.damageTaken)
                },${p.longestKill},${p.shots},${p.hits}`
            ).join(";")
        }`;
    }

    boardPlayers(): net.SummaryPlayer[] {
        return this.game.playerBarn.players.map((p) => {
            const t = this.tallies.get(p.__id);
            return {
                id: p.__id,
                name: p.name,
                teamId: p.teamId,
                groupId: p.groupId,
                kills: p.kills,
                damage: p.damageDealt,
                damageTaken: p.damageTaken,
                timeAlive: p.timeAlive,
                dead: p.dead,
                killedBy: p.dead && p.killedBy && p.killedBy !== p ? p.killedBy.__id : 0,
                killedWith: p.dead ? t?.killedWith ?? "" : "",
                topWeapon: [...t?.weapons ?? []].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "",
                longestKill: t?.longestKill ?? 0,
                shots: t?.shots ?? 0,
                hits: Math.min(t?.hits ?? 0, t?.shots ?? 0),
            };
        });
    }

    /** The match just ended: the final board goes out shortly. */
    matchEnded() {
        this.finalAt ??= this.time + 1.2;
    }

    sample() {
        const gas = this.game.gas;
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
            gas: { x: gas.currentPos.x, y: gas.currentPos.y, rad: gas.currentRad },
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
                    | ((p.layer & 3) << 3) | (bag << 5),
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

    /** A door just opened or closed (`before`: where it was). */
    onDoor(o: Obstacle, before: DoorState) {
        let d = this.doors.get(o.__id);
        if (!d) this.doors.set(o.__id, d = { first: before, moves: [] });
        d.moves.push({ t: this.time, x: o.pos.x, y: o.pos.y, ori: o.ori, open: !!o.door?.open });
    }

    onShot(p: Player, bullets = 1) {
        this.firedSince.add(p.__id);
        this.tally(p.__id).shots += bullets;
    }

    onBulletHit(shooter: Player | undefined, victim: Player) {
        if (!shooter || shooter === victim || shooter.teamId === victim.teamId || victim.dead) return;
        this.tally(shooter.__id).hits++;
    }

    onSwing(p: Player) {
        this.swungSince.add(p.__id);
    }

    tally(id: number): Tally {
        let t = this.tallies.get(id);
        if (!t) this.tallies.set(id, t = { weapons: new Map(), longestKill: 0, killedWith: "", shots: 0, hits: 0 });
        return t;
    }

    /** the real person at the other end, if there is one (not a bot) */
    personOf(p: Player): Client | undefined {
        return p.client && !(p.client.socket instanceof NoOpSocket) ? p.client : undefined;
    }

    slotsOf(client: Client) {
        let s = this.mine.get(client);
        if (!s) this.mine.set(client, s = { best: {}, death: {} });
        return s;
    }

    onKill(killer: Player | undefined, victim: Player, weapon = "", damageType?: number) {
        const own = !!killer && killer !== victim && killer.teamId !== victim.teamId;
        this.kills.push({
            t: this.time,
            killerId: own ? killer!.__id : 0,
            victimId: victim.__id,
            x: victim.pos.x,
            y: victim.pos.y,
            layer: victim.layer,
            weapon,
        });
        while (this.kills.length && this.kills[0].t < this.time - KEEP - STREAK) this.kills.shift();

        this.tally(victim.__id).killedWith = weapon;
        const dead = this.personOf(victim);
        if (dead) {
            this.slotsOf(dead).death.pending = {
                score: 0,
                starId: victim.__id,
                otherId: killer && killer !== victim ? killer.__id : 0,
                kills: 0,
                start: this.time - DEATH_LEAD_IN,
                end: this.time + DEATH_FOLLOW,
            };
        }
        if (!own) return;

        const t = this.tally(killer!.__id);
        if (weapon) t.weapons.set(weapon, (t.weapons.get(weapon) ?? 0) + 1);
        // (bleeding out counts as a kill too, but by then the killer may be anywhere)
        if (weapon && damageType === GameConfig.DamageType.Player) {
            t.longestKill = Math.max(t.longestKill, v2.distance(killer!.pos, victim.pos));
        }

        const streak = this.kills.filter((k) => k.killerId === killer!.__id && k.t > this.time - STREAK);
        // more kills is better; at equal kills, faster is better
        const span = this.time - streak[0].t;
        const moment: Moment = {
            score: streak.length * 100 - span,
            starId: killer!.__id,
            otherId: 0,
            kills: streak.length,
            start: Math.max(streak[0].t - LEAD_IN, this.time - KEEP + 0.5),
            end: this.time + FOLLOW,
        };
        const consider = (slot: Slot) => {
            const top = Math.max(slot.clip?.moment.score ?? -Infinity, slot.pending?.score ?? -Infinity);
            if (moment.score > top) slot.pending = moment;
        };
        consider(this.best);
        const person = this.personOf(killer!);
        if (person) consider(this.slotsOf(person).best);
    }

    /** Cuts the replays of moments that were over by `time`. */
    cutDue(time: number) {
        const cut = (slot: Slot) => {
            const m = slot.pending;
            if (!m || m.end > time) return;
            slot.pending = undefined;
            // (somebody's best moment is often the match's too: one clip does for both)
            slot.clip = this.best.clip?.moment === m ? this.best.clip : this.cut(m) ?? slot.clip;
        };
        cut(this.best);
        for (const [client, s] of this.mine) {
            if (client.socket.closed()) {
                this.mine.delete(client);
                continue;
            }
            cut(s.best);
            cut(s.death);
        }
    }

    /** Cuts a moment out of what's been recorded. */
    cut(m: Moment): Clip | undefined {
        const frames = this.frames.filter((f) => f.t >= m.start && f.t <= m.end);
        if (!frames.length) return undefined;

        // who's in it: the star, and whoever came closest to them
        const closest = new Map<number, number>([[m.starId, 0]]);
        if (m.otherId) closest.set(m.otherId, 0);
        for (const f of frames) {
            const i = f.ids.indexOf(m.starId);
            if (i < 0) continue;
            // (every player in every frame: worked out without making a vector for each)
            const sx = f.xs[i];
            const sy = f.ys[i];
            for (let j = 0; j < f.ids.length; j++) {
                const dx = f.xs[j] - sx;
                const dy = f.ys[j] - sy;
                if (dx * dx + dy * dy > NEAR * NEAR) continue;
                const d = Math.sqrt(dx * dx + dy * dy);
                const was = closest.get(f.ids[j]);
                if (was === undefined || d < was) closest.set(f.ids[j], d);
            }
        }
        // their victims too, however far off (a sniper's), as long as it's within reach of one scene
        for (const k of this.kills) {
            if (k.killerId !== m.starId || k.t < m.start || k.t > m.end || closest.has(k.victimId)) continue;
            const f = frames.findLast((f) => f.t <= k.t && f.ids.includes(m.starId));
            if (!f) continue;
            const i = f.ids.indexOf(m.starId);
            if (v2.distance(v2.create(f.xs[i], f.ys[i]), k) < FAR) closest.set(k.victimId, 0);
        }
        const ids = [...closest.entries()].sort((a, b) => a[1] - b[1]).slice(0, MAX_IN_REPLAY).map(([id]) => id);
        const index = new Map(ids.map((id, i) => [id, i]));

        const strings: string[] = [];
        const str = stringTable(strings);
        const outfits = ids.map((id) => Math.max(str(this.outfits.get(id) ?? "outfitBase"), 0));

        // the star's path (and where people fell), to frame the scene around
        let min = v2.create(Infinity, Infinity);
        let max = v2.create(-Infinity, -Infinity);
        let layer = -1;
        let below = false;
        // the layer the star was on at their first kill (or when they died) is the one the scene shows
        const layerAt = this.kills.find((k) => k.t >= m.start && k.killerId === m.starId && m.kills)?.t ?? m.end;
        const out: net.HighlightEntry[][] = frames.map((f) => {
            const list: net.HighlightEntry[] = [];
            for (let j = 0; j < f.ids.length; j++) {
                const idx = index.get(f.ids[j]);
                if (idx === undefined) continue;
                const flags = f.flags[j];
                if (f.ids[j] === m.starId) {
                    min = v2.minElems(min, v2.create(f.xs[j], f.ys[j]));
                    max = v2.maxElems(max, v2.create(f.xs[j], f.ys[j]));
                    if (layer < 0 || f.t <= layerAt) layer = flags & 8 ? 1 : 0;
                }
                if (flags & 8) below = true;
                list.push({
                    idx,
                    x: f.xs[j],
                    y: f.ys[j],
                    dir: f.dirs[j],
                    downed: !!(flags & 1),
                    fired: !!(flags & 2),
                    swung: !!(flags & 4),
                    layer: (flags >> 3) & 3,
                    bag: (flags >> 5) & 3,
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
            events.push({
                frame,
                killer: index.get(k.killerId) ?? -1,
                victim,
                x: k.x,
                y: k.y,
                layer: k.layer,
                weapon: str(k.weapon),
            });
            min = v2.minElems(min, v2.create(k.x, k.y));
            max = v2.maxElems(max, v2.create(k.x, k.y));
        }
        // whoever killed them: the scene takes in where they came from and shot from (you can watch them too)
        if (m.otherId) {
            const mid = v2.mul(v2.add(min, max), 0.5);
            for (const f of frames) {
                const j = f.ids.indexOf(m.otherId);
                if (j < 0) continue;
                const at = v2.create(f.xs[j], f.ys[j]);
                if (v2.distance(at, mid) >= FAR) continue;
                min = v2.minElems(min, at);
                max = v2.maxElems(max, at);
            }
        }
        if (!Number.isFinite(min.x)) {
            min = v2.create(0, 0);
            max = v2.create(0, 0);
        }
        layer = Math.max(layer, 0);
        min = v2.sub(min, v2.create(SCENE_PAD, SCENE_PAD));
        max = v2.add(max, v2.create(SCENE_PAD, SCENE_PAD));
        const inScene = (x: number, y: number) => x >= min.x && x <= max.x && y >= min.y && y <= max.y;
        // (what's on stairs can be seen from both levels)
        const shown = (l: number) => below || l !== 1;
        const t0 = frames[0].t;

        const props: net.HighlightProp[][] = frames.map((f) =>
            f.props
                .filter((p) => shown(p.layer) && inScene(p.x, p.y))
                .slice(0, 255)
                .map((p) => ({ type: p.type ? str(p.type) : -1, x: p.x, y: p.y, z: p.z, layer: p.layer }))
        );

        const bullets: net.HighlightBullet[] = [];
        for (const b of this.bullets) {
            if (bullets.length >= MAX_BULLETS) break;
            if (b.t1 < t0 || b.t0 > m.end || !shown(b.layer)) continue;
            if (!inScene(b.x0, b.y0) && !inScene(b.x1, b.y1)) continue;
            bullets.push({
                t: b.t0 - t0,
                dur: b.t1 - b.t0,
                x0: b.x0,
                y0: b.y0,
                x1: b.x1,
                y1: b.y1,
                type: str(b.type),
                layer: b.layer,
            });
        }
        const explosions: net.HighlightExplosion[] = [];
        for (const e of this.explosions) {
            if (e.t < t0 || e.t > m.end || !shown(e.layer) || !inScene(e.x, e.y)) continue;
            explosions.push({ t: e.t - t0, x: e.x, y: e.y, type: str(e.type), layer: e.layer });
        }

        return {
            moment: m,
            t0,
            data: {
                starId: m.starId,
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
                obstacles: [],
                doors: [],
                buildings: [],
                structures: [],
                gas: frames.filter((_, i) => i % net.GAS_EVERY === 0).map((f) => f.gas),
            },
            min,
            max,
            deadRoofs: new Set(this.game.map.buildings.filter((b) => b.ceilingDead).map((b) => b.__id)),
            below,
            hasScene: false,
        };
    }

    /**
     * Adds the map around a clip, as it was then: what got destroyed during it goes at the moment it did, what was
     * destroyed later is still standing. Done when a clip is sent, as most never are (a better one comes along).
     */
    addScene(clip: Clip) {
        if (clip.hasScene) return;
        clip.hasScene = true;
        const { data, moment, t0, min, max, below } = clip;
        const str = stringTable(data.strings);
        const objs = this.game.grid.intersectCollider(collider.createAabb(min, max));
        for (const o of objs) {
            if (o.__type === ObjectType.Structure) {
                if (data.structures.length < 255) {
                    data.structures.push({ type: str(o.type), x: o.pos.x, y: o.pos.y, ori: o.ori });
                }
                continue;
            }
            if (o.__type !== ObjectType.Obstacle && o.__type !== ObjectType.Building) continue;
            if (o.layer === 1 && !below) continue;
            if (o.__type === ObjectType.Building) {
                data.buildings.push({
                    type: str(o.type),
                    x: o.pos.x,
                    y: o.pos.y,
                    ori: o.ori,
                    layer: o.layer,
                    ceilingDead: clip.deadRoofs.has(o.__id),
                });
                continue;
            }
            if (data.obstacles.length >= MAX_OBSTACLES) continue;
            let deadAt = Infinity;
            let scale = o.scale;
            if (o.dead) {
                const at = this.obstacleDeaths.get(o.__id) ?? 0;
                if (at <= moment.end) deadAt = Math.max(at - t0, 0);
                // still standing at the start: not yet shrunk by what broke it
                if (deadAt > 0) scale = o.maxScale;
            }
            // doors: as they were at the start, then every time one opened or closed
            let place: DoorState = { x: o.pos.x, y: o.pos.y, ori: o.ori };
            const door = this.doors.get(o.__id);
            if (door) {
                place = door.moves.findLast((d) => d.t <= t0) ?? door.first;
                for (const d of door.moves) {
                    if (d.t <= t0 || d.t > moment.end || data.doors.length >= MAX_DOORS) continue;
                    data.doors.push({
                        obstacle: data.obstacles.length,
                        t: d.t - t0,
                        x: d.x,
                        y: d.y,
                        ori: d.ori,
                        open: d.open,
                    });
                }
            }
            data.obstacles.push({
                type: str(o.type),
                x: place.x,
                y: place.y,
                ori: place.ori,
                layer: o.layer,
                scale,
                deadAt,
            });
        }
    }

    /** The board, and the replays for `client` (without one: just the match's best). */
    makeMsg(final: boolean, client?: Client): net.MatchSummaryMsg {
        // moments still recording their last seconds: cut them now with what we have
        if (final) this.cutDue(Infinity);
        const msg = new net.MatchSummaryMsg();
        msg.final = final;
        msg.winningTeamId = this.game.winningTeamId || 0;
        msg.players = this.boardPlayers();
        const add = (clip: Clip | undefined, kind: net.HighlightKind) => {
            if (!clip) return;
            this.addScene(clip);
            msg.clips.push({ ...clip.data, kind });
        };
        const own = client && this.mine.get(client);
        add(this.best.clip, net.HighlightKind.Match);
        if (own?.best.clip !== this.best.clip) add(own?.best.clip, net.HighlightKind.Mine);
        add(own?.death.clip, net.HighlightKind.Death);
        return msg;
    }

    /** Sends the board (and replays) to one player and whoever is spectating them, in a moment. */
    sendTo(player: Player) {
        const clients = [player.client, ...player.spectators].filter((c) => !(c.socket instanceof NoOpSocket));
        if (clients.length) this.outbox.push({ at: this.time + SEND_DELAY, clients });
    }

    send(client: Client, final: boolean) {
        if (client.socket.closed()) return;
        const msg = this.makeMsg(final, client);
        client.sendData(this.serialize(msg));
        if (!final) this.watchers.set(client, this.boardKey(msg.players));
    }

    /** The match is over: the full board to everyone still connected. */
    sendFinal() {
        if (this.sentFinal) return;
        this.sentFinal = true;
        this.outbox.length = 0;
        for (const c of this.game.clientBarn.clients) if (!(c.socket instanceof NoOpSocket)) this.send(c, true);
    }

    serialize(msg: net.MatchSummaryMsg) {
        const stream = new net.MsgStream(new ArrayBuffer(1 << 20), true);
        stream.serializeMsg(net.MsgType.MatchSummary, msg);
        return stream.getBuffer();
    }
}
