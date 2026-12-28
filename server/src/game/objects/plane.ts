import type { MapDef } from "../../../../shared/defs/mapDefs.ts";
import { GameObjectDefs, MapObjectDefs } from "../../../../shared/defs/register.ts";
import { FactionTeam, GameConfig, type Plane as PlaneType } from "../../../../shared/gameConfig.ts";
import { Constants } from "../../../../shared/net/net.ts";
import { ObjectType } from "../../../../shared/net/objectSerializeFns.ts";
import { type AABB, coldet, type Collider } from "../../../../shared/utils/coldet.ts";
import { collider } from "../../../../shared/utils/collider.ts";
import { math } from "../../../../shared/utils/math.ts";
import { assert, util } from "../../../../shared/utils/util.ts";
import { v2, type Vec2 } from "../../../../shared/utils/v2.ts";
import type { Game } from "../game.ts";
import type { Team } from "../group.ts";
import type { Player } from "./player.ts";

interface ScheduledAirDrop {
    type: string;
    pos: Vec2;
    collider: Collider;
}

// amount of seconds to travel to target
const AIRDROP_PLANE_SPAWN_DIST = GameConfig.airdrop.planeVel * 15;
const AIRSTRIKE_PLANE_SPAWN_DIST = GameConfig.airstrike.planeVel * 2.5;

type PlaneOptions = MapDef["gameConfig"]["planes"]["timings"][number]["options"];

const MAX_ID = 255;

// comeback airdrops (see PlaneBarn.checkComeback)
/** a faction gets one when it has at most this fraction of the other factions' average alive count... */
const COMEBACK_RATIO = 0.6;
/** ...and is at least this many players behind that average */
const COMEBACK_MIN_GAP = 2;
/** at most this many per faction per match (and one per gas stage) */
const COMEBACK_MAX = 2;
/** this far behind (fraction, or players) and it's the golden crate rather than the map's regular one */
const COMEBACK_GOLDEN_RATIO = 0.35;
const COMEBACK_GOLDEN_GAP = 8;
/** teammates this close together count as one group */
const COMEBACK_GROUP_RAD = 30;
/** landing spots tried, this far from the group (not on top of them: a crate crushes) */
const COMEBACK_SAMPLES = 10;
const COMEBACK_DROP_MIN = 15;
const COMEBACK_DROP_MAX = 25;
/** if the group is outside the next zone, try again this much closer to it */
const COMEBACK_ZONE_STEP = 40;

export class PlaneBarn {
    planes: Plane[] = [];

    freeIds: number[] = [];
    idNext = 1;

    /** bounds where the plane can exist, not the bounds of the plane itself */
    planeBounds: AABB;

    scheduledPlanes: Array<{
        time: number;
        options: PlaneOptions;
    }> = [];

    newAirstrikeZones: {
        pos: Vec2;
        rad: number;
        duration: number;
    }[] = [];
    airstrikeZones: AirstrikeZone[] = [];

    /** the once-a-match comeback airstrike has gone out */
    sentHelp = false;
    /** the golden comeback crate has gone out: only one a match, later comebacks get the map's regular crate */
    sentGolden = false;
    /** comeback airdrops per faction: how many so far, and the gas stage of the last one */
    comebackSent = new Map<number, { count: number; circle: number }>();

    constructor(readonly game: Game) {
        this.planeBounds = collider.createAabb(
            v2.create(-256, -256),
            v2.create(game.map.width + 256, game.map.height + 256),
        );
    }
    update(dt: number) {
        for (let i = 0; i < this.planes.length; i++) {
            const plane = this.planes[i];
            plane.update(dt);

            if (
                !coldet.testPointAabb(
                    plane.pos,
                    this.planeBounds.min,
                    this.planeBounds.max,
                )
                && plane.actionComplete
            ) {
                this.planes.splice(i, 1);
                i--;
                this.freeIds.push(plane.id);
            }
        }

        for (let i = 0; i < this.airstrikeZones.length; i++) {
            const zone = this.airstrikeZones[i];
            zone.update(dt);
            if (zone.durationTicker <= 0) {
                this.airstrikeZones.splice(i, 1);
                i--;
            }
        }

        for (let i = 0; i < this.scheduledPlanes.length; i++) {
            const scheduledPlane = this.scheduledPlanes[i];
            scheduledPlane.time -= dt;
            if (scheduledPlane.time <= 0) {
                this.scheduledPlanes.splice(i, 1);
                i--;

                const options = scheduledPlane.options;
                switch (options.type) {
                    case GameConfig.Plane.Airdrop: {
                        this.addAirdrop(
                            v2.add(
                                this.game.gas.posNew,
                                util.randomPointInCircle(this.game.gas.radNew),
                            ),
                            options.airdropType,
                        );
                        break;
                    }
                    case GameConfig.Plane.Airstrike: {
                        assert(options.airstrikeZoneRad); // only option that MUST be defined
                        const rad = options.airstrikeZoneRad;
                        const timeBeforeStart = options.wait ?? 1.5;
                        const airstrikeInterval = options.delay ?? 1;
                        const planeCount = options.numPlanes
                            ? util.weightedRandom(options.numPlanes).count
                            : 3;
                        const pos = this.getAirstrikeZonePos(rad);

                        this.addAirstrikeZone(
                            pos,
                            rad,
                            planeCount,
                            timeBeforeStart,
                            airstrikeInterval,
                        );
                        break;
                    }
                }
            }
        }
    }

    /** teamId: only look at that faction's players (the comeback airstrike goes over the leaders) */
    getAirstrikeZonePos(rad: number, teamId?: number) {
        // airstrike zones should occur over high player density areas
        // will look for the highest density area until an area with at least 1/3 of the players is found
        let pos = v2.copy(this.game.gas.posNew); // defaults to center of safe zone
        let connectedPlayers = this.game.playerBarn.livingPlayers.filter(
            (p) => !p.disconnected && (teamId === undefined || p.teamId === teamId),
        );
        util.shuffleArray(connectedPlayers);
        let highestPlayerCount = 0;
        // if this is met, the zone is covering enough players and can break the loop
        const minPlayerCount = Math.floor(connectedPlayers.length / 3);
        for (let i = 0; i < connectedPlayers.length; i++) {
            const testPos = connectedPlayers[i].pos;

            const playerPercentage = this.game.grid
                .intersectCollider(collider.createCircle(testPos, rad))
                .filter(
                    (obj): obj is Player =>
                        obj.__type == ObjectType.Player
                        && !obj.dead
                        && obj.layer != 1
                        && !obj.disconnected
                        && (teamId === undefined || obj.teamId === teamId),
                ).length;

            if (highestPlayerCount < playerPercentage) {
                highestPlayerCount = playerPercentage;
                pos = testPos;
                if (highestPlayerCount > minPlayerCount) break;
            }
        }

        pos = v2.add(pos, util.randomPointInCircle(3));
        this.game.map.clampToMapBounds(pos);

        return pos;
    }

    flush() {
        this.newAirstrikeZones.length = 0;
    }

    schedulePlane(time: number, options: PlaneOptions) {
        this.scheduledPlanes.push({
            time,
            options,
        });
    }

    addAirstrikeZone(
        pos: Vec2,
        rad: number,
        planeCount: number,
        timeBeforeStart: number,
        airstrikeInterval: number,
    ) {
        const timeToDropZone = 2.5; // takes 2.5 seconds from when a plane is called to reach its drop zone
        const finishBuffer = 2.5; // 2.5 second buffer after all planes are done
        const duration = timeBeforeStart
            + timeToDropZone
            + planeCount * airstrikeInterval
            + finishBuffer;

        assert(rad <= Constants.AirstrikeZoneMaxRad);
        assert(duration <= Constants.AirstrikeZoneMaxDuration);

        this.newAirstrikeZones.push({
            pos,
            rad,
            duration,
        });

        const zone = new AirstrikeZone(
            this.game,
            pos,
            rad,
            duration,
            planeCount,
            timeBeforeStart,
            airstrikeInterval,
        );
        this.airstrikeZones.push(zone);
        this.game.playerBarn.addMapPing("ping_airstrike", pos);
    }

    /**
     * Comeback airdrops (faction modes): a faction that's fallen well behind the others gets a crate dropped
     * where it can actually use it. At most one per gas stage and COMEBACK_MAX per match for each faction.
     * Called whenever someone is knocked or killed, since that's when alive counts change.
     */
    checkComeback(): void {
        // 50v50 keeps the original golden airdrop: one a match, as soon as one team gets ahead
        if (this.game.map.factionMode && !this.game.map.multiFactionMode) {
            if (this.originalGoldenDue()) this.sendOriginalGolden();
            return;
        }
        const team = this.comebackTeam();
        if (team) this.helpLosingTeam(team);
    }

    /** The faction most in need of a comeback airdrop right now, if any. */
    comebackTeam(): Team | undefined {
        if (this.game.gas.circleIdx == 0) return undefined;
        const counts = this.game.playerBarn.teams
            .map((team) => ({ team, alive: team.livingPlayers.filter((p) => !p.disconnected).length }))
            .filter((c) => c.alive > 0);
        if (counts.length < 2) return undefined;

        let worst: { team: Team; ratio: number } | undefined;
        for (const c of counts) {
            const sent = this.comebackSent.get(c.team.id);
            if (sent && (sent.count >= COMEBACK_MAX || sent.circle === this.game.gas.circleIdx)) continue;
            const others = counts.filter((o) => o !== c);
            const avg = others.reduce((sum, o) => sum + o.alive, 0) / others.length;
            const ratio = c.alive / avg;
            if (ratio > COMEBACK_RATIO || avg - c.alive < COMEBACK_MIN_GAP) continue;
            // nobody standing to go and get it
            if (!c.team.livingPlayers.some((p) => !p.disconnected && !p.downed)) continue;
            if (!worst || ratio < worst.ratio) worst = { team: c.team, ratio };
        }
        return worst?.team;
    }

    /** The original rule (50v50): the golden airdrop hasn't gone out and one team leads by 10% or 5 players. */
    originalGoldenDue(): boolean {
        if (this.sentHelp || this.game.gas.circleIdx == 0) return false;

        const aliveCounts = this.game.playerBarn.teams
            .map((team) => team.livingPlayers.filter((p) => !p.disconnected).length)
            .filter((count) => count > 0);
        if (aliveCounts.length < 2) return false;

        const maxAliveCount = Math.max(...aliveCounts);
        const minAliveCount = Math.min(...aliveCounts);

        const threshold = (maxAliveCount - minAliveCount) / (maxAliveCount + minAliveCount);
        const difference = maxAliveCount - minAliveCount;
        return threshold >= 0.1 || difference >= 5;
    }

    /**
     * The original golden airdrop (50v50): next to the losing team's player furthest from the winning team,
     * with an airstrike on the map.
     */
    sendOriginalGolden(): void {
        const aliveTeams = this.game.playerBarn.getAliveTeams();
        if (aliveTeams.length < 2) return;

        const losingTeam = aliveTeams.reduce((losingTeam, team) =>
            losingTeam.livingPlayers.length < team.livingPlayers.length
                ? losingTeam
                : team
        );
        const winningTeam = aliveTeams.reduce((winningTeam, team) =>
            winningTeam.livingPlayers.length > team.livingPlayers.length
                ? winningTeam
                : team
        );

        const winningTeamMean = v2.create(0, 0);
        for (let i = 0; i < winningTeam.livingPlayers.length; i++) {
            const player = winningTeam.livingPlayers[i];
            if (player.disconnected) continue;
            winningTeamMean.x += player.pos.x;
            winningTeamMean.y += player.pos.y;
        }

        winningTeamMean.x /= winningTeam.livingPlayers.length;
        winningTeamMean.y /= winningTeam.livingPlayers.length;

        const players = losingTeam.livingPlayers.filter(
            (p) => !p.disconnected && !this.game.gas.isInGas(p.pos),
        );
        if (!players.length) return;

        const furthestLosingTeamPlayer = players.reduce((furthest, current) => {
            return v2.distance(winningTeamMean, furthest.pos)
                    > v2.distance(winningTeamMean, current.pos)
                ? furthest
                : current;
        }, players[0]);

        const pos = v2.add(furthestLosingTeamPlayer.pos, v2.randomUnit(5));
        this.addAirdrop(pos, this.goldenCrate());

        this.sentHelp = true;
        this.sentGolden = true;

        const airstrikeRad = 50;
        const airstrikeTimeBeforeStart = 1.5;
        const airstrikeInterval = 1;
        const airstrikePlaneCount = 5;
        const airstrikePos = this.getAirstrikeZonePos(airstrikeRad);

        this.addAirstrikeZone(
            airstrikePos,
            airstrikeRad,
            airstrikePlaneCount,
            airstrikeTimeBeforeStart,
            airstrikeInterval,
        );
    }

    /** kept for anything still asking the old question: is any faction owed a comeback airdrop? */
    isOneTeamWinning(): boolean {
        return !!this.comebackTeam();
    }

    helpLosingTeam(team = this.comebackTeam()): void {
        if (!team) return;
        const pos = this.comebackDropPos(team);
        if (!pos) return;

        const alive = (t: Team) => t.livingPlayers.filter((p) => !p.disconnected).length;
        const others = this.game.playerBarn.teams.filter((t) => t !== team && alive(t) > 0);
        const avg = others.reduce((sum, t) => sum + alive(t), 0) / Math.max(others.length, 1);
        const mine = alive(team);
        // a big gap gets the golden crate, a smaller one the map's regular crate
        const big = !this.sentGolden && (mine <= avg * COMEBACK_GOLDEN_RATIO || avg - mine >= COMEBACK_GOLDEN_GAP);
        const type = big ? this.goldenCrate() : util.weightedRandom(this.game.map.mapDef.gameConfig.planes.crates).name;

        const landing = this.addAirdrop(pos, type);
        if (!landing) return;
        if (big) this.sentGolden = true;
        // the plane takes ~15 s to get there: only the faction it's for sees where it's going until it lands
        this.game.playerBarn.addMapPing("ping_airdrop", landing, 0, team.id);

        const sent = this.comebackSent.get(team.id);
        this.comebackSent.set(team.id, { count: (sent?.count ?? 0) + 1, circle: this.game.gas.circleIdx });

        if (this.sentHelp) return;
        this.sentHelp = true;

        // once a match: an airstrike over the leading faction's biggest group
        const leader = others.reduce<Team | undefined>((a, t) => (!a || alive(t) > alive(a) ? t : a), undefined);
        const airstrikeRad = 50;
        const airstrikeTimeBeforeStart = 1.5;
        const airstrikeInterval = 1;
        const airstrikePlaneCount = 5;
        const airstrikePos = this.getAirstrikeZonePos(airstrikeRad, leader?.id);

        this.addAirstrikeZone(
            airstrikePos,
            airstrikeRad,
            airstrikePlaneCount,
            airstrikeTimeBeforeStart,
            airstrikeInterval,
        );
    }

    /**
     * Where a comeback crate should land: near the faction's biggest group (not a straggler), inside the next
     * safe zone, and as far from any enemy as possible. Undefined when the faction has nobody standing.
     */
    comebackDropPos(team: Team): Vec2 | undefined {
        const standing = team.livingPlayers.filter((p) => !p.disconnected && !p.downed);
        if (!standing.length) return undefined;
        const enemies = this.game.playerBarn.livingPlayers.filter((p) => !p.disconnected && p.teamId !== team.id);

        // the biggest group: whoever has the most standing teammates around them, and the middle of that bunch
        let group: Player[] = [];
        for (const p of standing) {
            const near = standing.filter((o) => v2.distance(o.pos, p.pos) <= COMEBACK_GROUP_RAD);
            if (near.length > group.length) group = near;
        }
        const center = v2.create(0, 0);
        for (const p of group) v2.set(center, v2.add(center, p.pos));
        v2.set(center, v2.div(center, group.length));

        const gas = this.game.gas;
        const zoneRad = Math.max(gas.radNew - 6, 0);
        const inZone = (pos: Vec2) => v2.distance(pos, gas.posNew) <= zoneRad;
        const enemyDist = (pos: Vec2) => {
            let min = Infinity;
            for (const e of enemies) min = Math.min(min, v2.distance(e.pos, pos));
            return min;
        };
        const ringAround = (anchor: Vec2) => {
            const points: Vec2[] = [];
            const start = Math.random() * Math.PI * 2;
            for (let i = 0; i < COMEBACK_SAMPLES; i++) {
                const angle = start + (i / COMEBACK_SAMPLES) * Math.PI * 2;
                const dist = util.random(COMEBACK_DROP_MIN, COMEBACK_DROP_MAX);
                const pos = v2.add(anchor, v2.create(Math.cos(angle) * dist, Math.sin(angle) * dist));
                this.game.map.clampToMapBounds(pos);
                points.push(pos);
            }
            return points;
        };

        // around the group first; if none of that is in the next zone, around a spot a little way towards it
        let candidates = ringAround(center).filter(inZone);
        if (!candidates.length && zoneRad > 0) {
            const toZone = v2.sub(gas.posNew, center);
            const len = v2.length(toZone);
            const step = Math.min(COMEBACK_ZONE_STEP, Math.max(len - zoneRad + COMEBACK_DROP_MAX, 0));
            const anchor = len > 0.001 ? v2.add(center, v2.mul(toZone, step / len)) : center;
            candidates = ringAround(anchor).filter(inZone);
        }
        if (!candidates.length) candidates = ringAround(center);

        let best: Vec2 | undefined;
        let bestDist = -Infinity;
        for (const pos of candidates) {
            const d = enemyDist(pos);
            if (d > bestDist) {
                best = pos;
                bestDist = d;
            }
        }
        return best;
    }

    /** returns where the crate will land (after nudging it clear of obstacles), or undefined if it couldn't */
    /** The map's golden crate (each faction map names its own), else by mode */
    goldenCrate(): string {
        const map = this.game.map;
        return map.mapDef.gameConfig.planes.factionGoldAirdrop
            ?? (map.potatoMode
                ? "airdrop_crate_04po"
                : map.multiFactionMode
                ? "airdrop_crate_04mf"
                : map.factionSnowMode
                ? "airdrop_crate_04x" // winter factions
                : "airdrop_crate_04");
    }

    addAirdrop(pos: Vec2, type?: string): Vec2 | undefined {
        let id = 1;
        if (this.idNext < MAX_ID) {
            id = this.idNext++;
        } else {
            if (this.freeIds.length > 0) {
                id = this.freeIds.shift()!;
            } else {
                assert(false, `Ran out of plane ids`);
            }
        }

        if (!id) {
            this.game.logger.warn("Plane Barn: ran out of IDs");
            return;
        }

        type ||= util.weightedRandom(this.game.map.mapDef.gameConfig.planes.crates).name;

        const def = MapObjectDefs.typeToDef(type, "obstacle");

        let collided = true;
        let airdropPos = v2.copy(pos);

        let attemps = 0;

        while (collided && attemps < 10000) {
            collided = false;
            attemps++;

            let coll = collider.transform(def.collision, airdropPos, 0, 1);
            const objs = this.game.grid.intersectCollider(coll);

            // move airdrop randomly a bit if we are still colliding with something...
            if (attemps % 100 > 75) {
                coll = collider.transform(coll, v2.mul(v2.randomUnit(), 3), 0, 1);
            }

            for (let i = 0; i < objs.length && !collided; i++) {
                const obj = objs[i];
                if (obj.layer !== 0) continue;
                // height check to make it so bombs can still spawn on top of obstacles like the
                // faction mode statues
                if (obj.__type === ObjectType.Obstacle && !obj.destructible) {
                    const intersection = collider.intersect(coll, obj.collider);
                    if (intersection) {
                        coll = collider.transform(
                            coll,
                            v2.mul(intersection.dir, -intersection.pen),
                            0,
                            1,
                        );
                        collided = true;
                        break;
                    }
                } else if (obj.__type === ObjectType.Building) {
                    if (obj.wallsToDestroy < Infinity) continue;
                    for (const zoomRegion of obj.zoomRegions) {
                        if (!zoomRegion.zoomIn) continue;
                        const intersection = collider.intersect(coll, zoomRegion.zoomIn);
                        if (intersection) {
                            coll = collider.transform(
                                coll,
                                v2.mul(intersection.dir, -intersection.pen),
                                0,
                                1,
                            );
                            collided = true;
                            break;
                        }
                    }
                    if (collided) {
                        break;
                    }
                } else if (obj.__type === ObjectType.Airdrop) {
                    const intersection = collider.intersect(coll, obj.crateCollision);
                    if (intersection) {
                        coll = collider.transform(
                            coll,
                            v2.mul(intersection.dir, -intersection.pen),
                            0,
                            1,
                        );
                        collided = true;
                        break;
                    }
                }
            }
            for (let i = 0; i < this.planes.length && !collided; i++) {
                const plane = this.planes[i];
                if (plane.action !== GameConfig.Plane.Airdrop) continue;
                if (plane.actionComplete) continue;
                const airdrop = (plane as AirdropPlane).airDrop;

                const intersection = collider.intersect(coll, airdrop.collider);
                if (intersection) {
                    coll = collider.transform(
                        coll,
                        v2.mul(intersection.dir, -intersection.pen),
                        0,
                        1,
                    );
                    collided = true;
                    break;
                }
            }

            let rad: number;
            switch (coll.type) {
                case collider.Type.Aabb:
                    const width = coll.max.x - coll.min.x;
                    const height = coll.max.y - coll.min.y;
                    airdropPos = v2.create(
                        coll.min.x + width / 2,
                        coll.min.y + height / 2,
                    );
                    rad = math.max(width, height);
                    break;
                case collider.Type.Circle:
                    airdropPos = coll.pos;
                    rad = coll.rad;
                    break;
            }

            this.game.map.clampToMapBounds(airdropPos, rad);
        }

        const airdrop: ScheduledAirDrop = {
            type,
            pos: airdropPos,
            collider: collider.transform(def.collision, airdropPos, 0, 1),
        };

        const planePos = v2.add(pos, v2.mul(v2.randomUnit(), AIRDROP_PLANE_SPAWN_DIST));

        const toPlanePos = v2.sub(airdropPos, planePos);
        let len = v2.length(toPlanePos);
        let dir = len > 0.00001 ? v2.div(toPlanePos, len) : v2.create(1, 0);

        const plane = new AirdropPlane(this.game, id, planePos, dir, airdrop);
        this.planes.push(plane);
        return airdropPos;
    }

    addAirStrike(pos: Vec2, dir: Vec2, playerId?: number) {
        let id = 1;
        if (this.idNext < MAX_ID) {
            id = this.idNext++;
        } else {
            if (this.freeIds.length > 0) {
                id = this.freeIds.shift()!;
            } else {
                assert(false, `Ran out of plane ids`);
            }
        }

        if (!id) {
            this.game.logger.warn("Plane Barn: ran out of IDs");
            return;
        }

        // necessary since something like projectile.pos could get passed in which would keep the reference.
        const posCopy = v2.copy(pos);
        const dirCopy = v2.copy(dir);

        const invertedDir = v2.neg(dirCopy);
        const planePos = v2.add(posCopy, v2.mul(invertedDir, AIRSTRIKE_PLANE_SPAWN_DIST));

        const planeConfig = GameConfig.airstrike;
        const bombPositions: Vec2[] = [];
        for (let i = 0; i < planeConfig.bombCount; i++) {
            let bombPos = v2.add(posCopy, v2.mul(dirCopy, planeConfig.bombOffset * i));
            bombPos = v2.add(bombPos, util.randomPointInCircle(planeConfig.bombJitter));
            bombPositions.push(bombPos);
        }

        const plane = new AirStrikePlane(
            this.game,
            id,
            planePos,
            posCopy,
            dirCopy,
            bombPositions,
            playerId ?? 0,
        );
        this.planes.push(plane);
    }
}

class AirstrikeZone {
    /** time until airstrike zone is completed */
    durationTicker = 0;
    /** time until airstrikes can start dropping in the zone */
    startTicker = 0;
    /** time inbetween airstrikes */
    airstrikeTicker = 0;
    planesLeft: number;

    pos: Vec2;
    rad: number;
    /** all planes for the zone fly in the same randomly chosen direction */
    planeDir: Vec2;

    airstrikeInterval: number;

    constructor(
        public game: Game,
        pos: Vec2,
        rad: number,
        duration: number,
        planeCount: number,
        timeBeforeStart: number,
        airstrikeInterval: number,
    ) {
        this.pos = pos;
        this.rad = rad;
        this.durationTicker = duration;
        this.planesLeft = planeCount;
        this.startTicker = timeBeforeStart;
        this.airstrikeInterval = airstrikeInterval;
        this.planeDir = v2.randomUnit();
    }

    getAirstrikePos(): Vec2 {
        // Random by default
        let pos = v2.add(this.pos, util.randomPointInCircle(this.rad));

        const planeConfig = GameConfig.airstrike;

        // 50% to aim at players above ground in range
        const aimChance = 0.5;
        if (Math.random() < aimChance) {
            let connectedPlayers = this.game.playerBarn.livingPlayers.filter(
                (p) => !p.disconnected,
            );
            util.shuffleArray(connectedPlayers);
            for (let i = 0; i < connectedPlayers.length; i++) {
                // Apply a random offset to the selected position
                const testPos = v2.add(
                    connectedPlayers[i].pos,
                    util.randomPointInCircle(
                        (planeConfig.bombCount * planeConfig.bombOffset) / 4,
                    ),
                );

                // Test if its within the zone
                if (
                    connectedPlayers[i].layer != 1
                    && v2.distance(this.pos, testPos) <= this.rad
                ) {
                    pos = testPos;
                    break;
                }
            }
        }

        // Offset the final position to make the bomb line centered
        const negPlaneDir = v2.neg(this.planeDir);
        const bombOffset = v2.mul(
            negPlaneDir,
            ((planeConfig.bombCount + 1.75) * planeConfig.bombOffset) / 2,
        );
        const offsetPos = v2.add(pos, bombOffset);

        return offsetPos;
    }

    update(dt: number) {
        this.durationTicker -= dt;

        if (this.startTicker > 0) {
            this.startTicker -= dt;

            if (this.startTicker <= 0) {
                const planePos = this.getAirstrikePos();
                this.game.planeBarn.addAirStrike(planePos, this.planeDir);
                this.airstrikeTicker = this.airstrikeInterval;
                this.planesLeft--;
            }
        }

        // can't drop airstrikes until start ticker is finished
        if (this.startTicker > 0) return;

        // no more airstrikes left
        if (this.planesLeft <= 0) return;

        if (this.airstrikeTicker > 0) {
            this.airstrikeTicker -= dt;

            if (this.airstrikeTicker <= 0) {
                const planePos = this.getAirstrikePos();
                this.game.planeBarn.addAirStrike(planePos, this.planeDir);
                this.airstrikeTicker = this.airstrikeInterval;
                this.planesLeft--;
            }
        }
    }
}

abstract class Plane {
    game: Game;
    planeBarn: PlaneBarn;
    config: typeof GameConfig.airdrop | typeof GameConfig.airstrike | typeof GameConfig.airstrike_mega;
    pos: Vec2;
    targetPos: Vec2;
    action: PlaneType;
    id: number;
    planeDir: Vec2;
    rad: number;
    actionComplete = false;

    constructor(
        game: Game,
        id: number,
        action: PlaneType,
        pos: Vec2,
        targetPos: Vec2,
        dir: Vec2,
    ) {
        this.game = game;
        this.planeBarn = game.planeBarn;
        this.action = action;
        this.pos = pos;
        this.targetPos = targetPos;
        this.id = id;
        this.planeDir = dir;
        switch (this.action) {
        case GameConfig.Plane.Airdrop:
            this.config = GameConfig.airdrop;
            break;
        case GameConfig.Plane.AirstrikeMega:
            this.config = GameConfig.airstrike_mega;
            break;
        case GameConfig.Plane.Airstrike:
        default:
            this.config = GameConfig.airstrike;
            break;
    }
        // this.config = this.action == GameConfig.Plane.Airdrop
        //     ? GameConfig.airdrop
        //     : GameConfig.airstrike;

        this.rad = this.config.planeRad;
    }

    update(dt: number) {
        this.pos = v2.add(this.pos, v2.mul(this.planeDir, this.config.planeVel * dt));
    }
}

class AirdropPlane extends Plane {
    airDrop: ScheduledAirDrop;

    constructor(game: Game, id: number, pos: Vec2, dir: Vec2, airdrop: ScheduledAirDrop) {
        super(game, id, GameConfig.Plane.Airdrop, pos, airdrop.pos, dir);
        this.airDrop = airdrop;
    }

    update(dt: number): void {
        super.update(dt);
        if (!this.actionComplete && v2.distance(this.pos, this.targetPos) < 5) {
            this.actionComplete = true;
            this.game.airdropBarn.addAirdrop(this.targetPos, this.airDrop.type);
        }
    }
}

class AirStrikePlane extends Plane {
    /** needed for kill credits and friendly fire prevention */
    playerId?: number;
    reachedDropZone = false;
    startPos: Vec2;
    bombCount = 0;
    bombType: string;
    bombPositions: Vec2[];
    // drop a bomb every 2 ticks
    dropDelayCounter = 2;

    constructor(
        game: Game,
        id: number,
        pos: Vec2,
        targetPos: Vec2,
        dir: Vec2,
        bombPositions: Vec2[],
        playerId?: number,
        bombType?: string,
    ) {
        super(game, id, GameConfig.Plane.Airstrike, pos, targetPos, dir);
        this.playerId = playerId;
        this.startPos = v2.copy(pos);
        this.bombPositions = bombPositions;
        const config = this.config as typeof GameConfig.airstrike;
        this.bombType = config.bombType ?? "bomb_iron";
    }

    dropBomb(pos: Vec2): void {
        const config = this.config as typeof GameConfig.airstrike;
        if (this.bombCount >= config.bombCount) return;

        this.bombCount++;
        const bombDef = GameObjectDefs.typeToDef(this.bombType, "throwable");
        this.game.projectileBarn.addProjectile(
            this.playerId ?? 0, // 0 means the projectile comes from the "game" itself not a player
            this.bombType,
            pos,
            5,
            0,
            v2.mul(this.planeDir, config.bombVel),
            bombDef.fuseTime,
            GameConfig.DamageType.Airstrike,
            undefined,
            "strobe", // for potato mode weapon swap
        );
    }

    update(dt: number) {
        super.update(dt);

        const startDir = v2.directionNormalized(this.targetPos, this.startPos);
        const currentDir = v2.directionNormalized(this.targetPos, this.pos);
        // if dot product is -1, that means the direction vectors are pointing opposite to each other
        // this can only happen if the plane has passed the targetPos meaning the drop zone has been reached
        if (!this.reachedDropZone && math.eqAbs(v2.dot(startDir, currentDir), -1)) {
            this.reachedDropZone = true;
        }

        if (!this.reachedDropZone) return;

        if (this.bombPositions.length == 0) {
            this.actionComplete = true;
            return;
        }

        if (this.dropDelayCounter % 2 == 0) {
            const pos = this.bombPositions.shift()!;
            this.dropBomb(pos);
            this.dropDelayCounter = 0;
        }
        this.dropDelayCounter++;
    }
}