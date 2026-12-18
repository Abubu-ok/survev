import { type LootDef } from "../../../../shared/defs/gameObjectDefs.ts";
import type { MapDef } from "../../../../shared/defs/mapDefs.ts";
import { GameObjectDefs } from "../../../../shared/defs/register.ts";
import { GameConfig } from "../../../../shared/gameConfig.ts";
import { ObjectType } from "../../../../shared/net/objectSerializeFns.ts";
import { type AABB, type Circle, coldet, type Collider } from "../../../../shared/utils/coldet.ts";
import { collider } from "../../../../shared/utils/collider.ts";
import { math } from "../../../../shared/utils/math.ts";
import type { River } from "../../../../shared/utils/river.ts";
import { assert, util } from "../../../../shared/utils/util.ts";
import { v2, type Vec2 } from "../../../../shared/utils/v2.ts";
import type { Game } from "../game.ts";
import { HashGrid } from "../grid.ts";
import { BaseGameObject } from "./gameObject.ts";
import type { MapIndicator } from "./mapIndicator.ts";
import type { Structure } from "./structure.ts";

const AMMO_OFFSET_X = 0.75;
const AMMO_OFFSET_Y = -0.075;
// distance from a bridge column at which lake current starts steering around it
const LAKE_AVOID_MARGIN = 4.0;
// lateral steering weight used to route lake loot around obstacles
const LAKE_AVOID_LATERAL_WEIGHT = 1.0;
// scale applied to the centerline pull while avoiding an obstacle
const LAKE_AVOID_CENTERING_SCALE = 0.15;

type LootTierItem = MapDef["lootTable"][string][number];

export class LootBarn {
    loots: Loot[] = [];
    newLoots: Loot[] = [];

    private _cachedTiers: Record<string, () => LootTierItem> = {};

    grid: HashGrid;
    /** loot that moved in the last update: it may have ended up touching other loot */
    private _moved: Loot[] = [];

    constructor(public game: Game) {
        this.grid = new HashGrid(this.game.map.width, this.game.map.height, 16);
    }

    update(dt: number) {
        // check for loot to loot collision on the hashgrid.
        // loot only starts touching other loot by moving, so only the cells around loot that's awake or
        // just moved need checking; most ticks that's none (big maps have 1000+ sleeping loot items)
        const active = new Set(this._moved);
        for (const loot of this.loots) {
            if (!loot.destroyed && loot.awake) active.add(loot);
        }
        if (active.size) {
            this.grid.check(
                this.loots,
                (a, b) => {
                    return (
                        (util.sameLayer(a.layer, b.layer) as boolean)
                        && coldet.testCircleCircle(a.pos, a.lootRad, b.pos, b.lootRad)
                    );
                },
                (a, b) => {
                    const res = coldet.intersectCircleCircle(
                        a.pos,
                        a.lootRad,
                        b.pos,
                        b.lootRad,
                    );
                    if (!res) return;

                    const forceFactor = 2.5;
                    const minForce = 0.125;
                    const forceA = math.max(res.pen / a.lootRad, minForce) * forceFactor;
                    const forceB = math.max(res.pen / b.lootRad, minForce) * forceFactor;
                    v2.set(a.pos, v2.sub(a.pos, v2.mul(res.dir, forceA * dt)));
                    v2.set(b.pos, v2.add(b.pos, v2.mul(res.dir, forceB * dt)));
                },
                [...active],
            );
        }

        this._moved = [];
        for (let i = 0; i < this.loots.length; i++) {
            const loot = this.loots[i];
            if (loot.destroyed) {
                this.loots.splice(i, 1);
                i--;
                continue;
            }
            if (loot.update(dt)) this._moved.push(loot);
        }
    }

    flush() {
        for (let i = 0; i < this.newLoots.length; i++) {
            this.newLoots[i].isOld = true;
            this.newLoots[i].serializeFull();
        }
        this.newLoots.length = 0;
    }

    addLoot(
        type: string,
        pos: Vec2,
        layer: number,
        count: number,
        options: {
            useCountForAmmo?: boolean;
            pushSpeed?: number;
            dir?: Vec2;
            noSideAmmo?: boolean;
            preloadGun?: boolean;
            source?: "player" | "obstacle" | "map";
            ownerId?: number;
        },
    ) {
        const {
            useCountForAmmo,
            pushSpeed,
            dir,
            noSideAmmo,
            preloadGun,
            source,
            ownerId,
        } = options;
        const def = GameObjectDefs.typeToDef(type);

        if (!("lootImg" in def)) {
            this.game.logger.warn("Invalid loot type:", type);
            return;
        }

        const loot = new Loot(
            this.game,
            type,
            pos,
            layer,
            count,
            pushSpeed,
            dir,
            ownerId,
        );
        this._addLoot(loot);

        if (noSideAmmo) return;

        if (
            def.type === "gun"
            && preloadGun
            && !def.ammoInfinite
            && source !== "player"
        ) {
            loot.isPreloadedGun = true;
        }

        if (def.type === "gun" && GameObjectDefs.typeExists(def.ammo) && !loot.isPreloadedGun) {
            const ammoCount = useCountForAmmo ? count : def.ammoSpawnCount;
            if (ammoCount <= 0) return;
            const halfAmmo = Math.ceil(ammoCount / 2);

            const leftAmmo = new Loot(
                this.game,
                def.ammo,
                v2.add(pos, v2.create(-AMMO_OFFSET_X, AMMO_OFFSET_Y)),
                layer,
                halfAmmo,
                pushSpeed,
                dir,
                ownerId,
            );
            this._addLoot(leftAmmo);

            if (ammoCount - halfAmmo >= 1) {
                const rightAmmo = new Loot(
                    this.game,
                    def.ammo,
                    v2.add(pos, v2.create(AMMO_OFFSET_X, AMMO_OFFSET_Y)),
                    layer,
                    ammoCount - halfAmmo,
                    pushSpeed,
                    dir,
                    ownerId,
                );
                this._addLoot(rightAmmo);
            }
        }
    }

    /**
     * Should be called in events of obstacles changing their collider, spawning, regrowing etc
     * Be careful to not call it too often
     */
    forceLootUpdates(collider: Collider, layer: number) {
        const loots = this.game.grid.intersectCollider(collider);
        for (let i = 0; i < loots.length; i++) {
            const obj = loots[i];
            if (obj.__type === ObjectType.Loot && util.sameLayer(obj.layer, layer)) {
                obj.forceUpdate = true;
            }
        }
    }

    private _addLoot(loot: Loot) {
        this.game.objectRegister.register(loot);
        this.loots.push(loot);
        this.newLoots.push(loot);
    }

    private _getLootTable(tier: string): LootTierItem {
        if (this._cachedTiers[tier]) {
            return this._cachedTiers[tier]();
        }
        const lootTable = this.game.map.mapDef.lootTable[tier];

        let total = 0.0;
        for (let i = 0; i < lootTable.length; i++) {
            total += lootTable[i].weight;
        }

        function fn() {
            let rng = util.random(0, total);
            let idx = 0;
            while (rng > lootTable[idx].weight) {
                rng -= lootTable[idx].weight;
                idx++;
            }
            return lootTable[idx];
        }
        this._cachedTiers[tier] = fn;
        return fn();
    }

    getLootTable(tier: string): LootTierItem | undefined {
        assert(
            this.game.map.mapDef.lootTable[tier],
            `Unknown loot tier with type ${tier}`,
        );

        let item: LootTierItem | undefined = this._getLootTable(tier);

        if (!item.name) {
            return undefined;
        }

        if (item.name.startsWith("tier_")) {
            item = this.getLootTable(item.name);
        }

        return item;
    }
}

export class Loot extends BaseGameObject {
    override readonly __type = ObjectType.Loot;
    bounds: AABB;

    isPreloadedGun = false;

    get hasOwner() {
        return this.ownerId !== 0;
    }
    ownerId = 0;

    removeOwnerTicker = 0;

    isOld = false;

    forceUpdate = true;

    layer: number;
    type: string;
    count: number;

    vel = v2.create(0, 0);
    // last position sent to clients
    // used to check when to set the loot to dirty
    lastClientPos = v2.create(0, 0);

    collider: Circle;
    rad: number;

    bellowBridge = false;

    mapIndicator?: MapIndicator;

    lootRad: number;

    constructor(
        game: Game,
        type: string,
        pos: Vec2,
        layer: number,
        count: number,
        pushSpeed = 4.75,
        dir?: Vec2,
        ownerId?: number,
    ) {
        super(game, pos);

        const def = GameObjectDefs.typeToDef(type) as LootDef;
        assert("lootImg" in def, `Invalid loot type ${type}`);

        this.layer = layer;
        this.type = type;
        this.count = def.type === "gun" ? 1 : count;
        this.ownerId = ownerId ?? 0;

        this.collider = collider.createCircle(pos, GameConfig.lootRadius[def.type]);
        this.collider.pos = this.pos;

        this.rad = this.collider.rad;
        // apparently original surviv loots had an extended hitbox
        // that was only used for loot to loot collision...
        // this seems to match it from the recorded packets
        this.lootRad = this.rad * 1.25;

        this.bounds = collider.createAabbExtents(
            v2.create(0, 0),
            v2.create(this.rad, this.rad),
        );

        if (def.mapIndicator) {
            this.mapIndicator = this.game.mapIndicatorBarn.allocIndicator(
                this.type,
                false,
            );
            this.mapIndicator?.updatePosition(this.pos);
        }

        this.pushLoot(dir ?? v2.randomUnit(), pushSpeed);
    }

    updatePos(newPos: Vec2): void {
        v2.set(this.pos, newPos);
        this.game.map.clampToMapBounds(this.pos, this.rad);
        this.setPartDirty();
    }

    refresh(): void {
        this.collider.pos = this.pos;
        this.game.grid.updateObject(this);
    }

    /** Moving, pushed, new, or nudged by an obstacle changing: asleep otherwise (see update). */
    get awake(): boolean {
        // (checked for every loot item every tick, so no function calls)
        const { vel, pos, lastClientPos } = this;
        return this.forceUpdate
            || Math.abs(vel.x) > 0.01 || Math.abs(vel.y) > 0.01
            || Math.abs(lastClientPos.x - pos.x) > 0.01 || Math.abs(lastClientPos.y - pos.y) > 0.01;
    }

    /** Returns true if the loot was awake and moved this tick. */
    update(dt: number): boolean {
        if (this.hasOwner) {
            const owner = this.game.objectRegister.getById(this.ownerId);
            this.removeOwnerTicker += dt;
            if (
                this.removeOwnerTicker > 2
                || !owner
                || (owner.__type === ObjectType.Player && (owner.dead || owner.disconnected))
            ) {
                this.ownerId = 0;
                this.setDirty();
            }
        }

        // make loots "sleep" if they are not moving
        // `forceUpdate` is set when obstacles around the loot change their colliders
        if (!this.awake) {
            return false;
        }
        this.forceUpdate = false;

        v2.set(this.vel, v2.mul(this.vel, 1 / (1 + dt * 2.5)));
        v2.set(this.pos, v2.add(this.pos, v2.mul(this.vel, dt)));

        const originalLayer = this.layer;

        let finalStair: Structure["stairs"][0] | undefined;

        // find a ground surface
        // used to check if e.g we are above a bridge
        // to ignore rivers
        // most of this logic was copied from map.getGroundSurface
        // but optimized for loot and to only do a single loop
        let surface = {
            type: "",
            zIdx: 0,
        };
        let avoidObstacles: Collider[] | undefined;

        const onStairs = this.layer & 0x2;

        let objs = this.game.grid.intersectGameObject(this);
        for (let i = 0; i < objs.length; i++) {
            const obj = objs[i];

            switch (obj.__type) {
                case ObjectType.Obstacle: {
                    if (!obj.collidable) continue;
                    if (!util.sameLayer(obj.layer, this.layer)) continue;
                    if (obj.dead) continue;

                    if (
                        this.game.lakeCurrentEnabled
                        && obj.type.startsWith("bridge_")
                        && obj.type.endsWith("_under_column")
                        && collider.intersectCircle(
                            obj.collider,
                            this.pos,
                            this.rad + LAKE_AVOID_MARGIN,
                        )
                    ) {
                        (avoidObstacles ??= []).push(obj.collider);
                    }

                    const collision = collider.intersectCircle(
                        obj.collider,
                        this.pos,
                        this.rad,
                    );
                    if (collision) {
                        v2.set(
                            this.pos,
                            v2.add(
                                this.pos,
                                v2.mul(collision.dir, collision.pen + 0.001),
                            ),
                        );
                    }
                    break;
                }
                case ObjectType.Building: {
                    // if we are bellow a bridge we need to ignore surfaces
                    // so the loot keeps flowing on the river
                    if (this.bellowBridge) continue;
                    // Prioritize layer0 building surfaces when on stairs
                    if (
                        (obj.layer !== this.layer && !onStairs)
                        || (obj.layer === 1 && onStairs)
                    ) {
                        continue;
                    }
                    if (surface.zIdx > obj.zIdx) continue;

                    for (let j = 0; j < obj.surfaces.length; j++) {
                        const objSurf = obj.surfaces[j];
                        for (let k = 0; k < objSurf.colliders.length; k++) {
                            if (coldet.test(objSurf.colliders[k], this.collider)) {
                                surface = {
                                    type: objSurf.type,
                                    zIdx: obj.zIdx,
                                };
                                break;
                            }
                        }
                    }
                    break;
                }
                case ObjectType.Decal: {
                    if (this.bellowBridge) continue;
                    if (!obj.collider || !obj.surface) continue;
                    if (!util.sameLayer(obj.layer, this.layer)) continue;
                    if (!coldet.test(obj.collider, this.collider)) continue;
                    // decal surfaces have priority
                    surface = {
                        type: obj.surface,
                        zIdx: 9999999,
                    };
                    break;
                }
                case ObjectType.Structure: {
                    finalStair = this.checkStructureStairs(obj, this.rad);
                    break;
                }
            }
        }

        if (this.layer === 0) {
            this.bellowBridge = false;
        }

        if (finalStair?.lootOnly) {
            this.bellowBridge = true;
        }

        let finalRiver: River | undefined;
        // ignore rivers if we are in the ocean
        const beachAABB = this.game.map.beachBounds;
        if (
            !surface.type
            && coldet.testPointAabb(this.pos, beachAABB.min, beachAABB.max)
        ) {
            const rivers = this.game.map.normalRivers;
            for (let i = 0; i < rivers.length; i++) {
                const river = rivers[i];
                if (
                    coldet.testPointAabb(this.pos, river.aabb.min, river.aabb.max)
                    && math.pointInsidePolygon(this.pos, river.waterPoly)
                ) {
                    finalRiver = river;
                    break;
                }
            }
        }

        if (finalRiver) {
            const tangent = finalRiver.spline.getTangent(
                finalRiver.spline.getClosestTtoPoint(this.pos),
            );
            this.pushLoot(tangent, 0.5 * dt);
        }

        // central lake current: loot in a looped lake (e.g. the multifaction
        // central lake) flows counter-clockwise around the lake center, with a
        // centering pull toward the lake centerline so it stays off both shores
        // instead of washing up. Only affects loot over water, not on the
        // central structure concrete.
        if (this.game.lakeCurrentEnabled) {
            for (let i = 0; i < this.game.map.lakes.length; i++) {
                const lake = this.game.map.lakes[i];
                if (
                    surface.type
                    || !coldet.testPointAabb(this.pos, lake.aabb.min, lake.aabb.max)
                    || !math.pointInsidePolygon(this.pos, lake.waterPoly)
                ) continue;

                const radialOut = v2.sub(this.pos, lake.center);
                const radialDist = v2.length(radialOut);
                if (radialDist < 1) continue;

                // counter-clockwise tangent around the lake center
                const tangent = v2.perp(v2.div(radialOut, radialDist));
                // pull toward the middle of the water ring (the centerline), away
                // from both the inner and outer shores
                const t = lake.spline.getClosestTtoPoint(this.pos);
                const onCenterline = lake.spline.getPos(t);
                const toCenter = v2.normalizeSafe(
                    v2.sub(onCenterline, this.pos),
                    v2.create(0.0, 0.0),
                );

                // steer around obstacles (e.g. bridge columns) that would
                // otherwise pin loot against them and block the flow
                let avoidingObstacle = false;
                let bypassDir: Vec2 | undefined;
                if (avoidObstacles?.length) {
                    let nearestDist = Number.MAX_VALUE;
                    let nearestCenter: Vec2 | undefined;
                    for (let j = 0; j < avoidObstacles.length; j++) {
                        const col = avoidObstacles[j];
                        let center: Vec2;
                        let distSqr: number;
                        if (col.type === collider.Type.Aabb) {
                            center = v2.mul(v2.add(col.min, col.max), 0.5);
                            const closest = v2.create(
                                math.clamp(this.pos.x, col.min.x, col.max.x),
                                math.clamp(this.pos.y, col.min.y, col.max.y),
                            );
                            distSqr = v2.lengthSqr(v2.sub(this.pos, closest));
                        } else {
                            center = col.pos;
                            const diff = v2.sub(this.pos, col.pos);
                            const dist = v2.length(diff);
                            const gap = Math.max(dist - col.rad, 0);
                            distSqr = gap * gap;
                        }
                        if (distSqr < nearestDist) {
                            nearestDist = distSqr;
                            nearestCenter = center;
                        }
                    }

                    if (nearestCenter) {
                        const radialOutUnit = v2.div(radialOut, radialDist);
                        const fromObstacle = v2.sub(this.pos, nearestCenter);
                        // pass on the side away from the obstacle; when
                        // perfectly aligned, default to the inner shore side
                        bypassDir =
                            v2.dot(fromObstacle, radialOutUnit) > 0.01
                                ? radialOutUnit
                                : v2.neg(radialOutUnit);
                        avoidingObstacle = true;
                    }
                }

                const inwardWeight = this.game.lakeCurrentInward
                    * (avoidingObstacle ? LAKE_AVOID_CENTERING_SCALE : 1);
                const flowDir = v2.add(
                    v2.mul(toCenter, inwardWeight),
                    v2.mul(tangent, this.game.lakeCurrentTangential),
                );
                if (bypassDir) {
                    v2.set(
                        flowDir,
                        v2.add(flowDir, v2.mul(bypassDir, LAKE_AVOID_LATERAL_WEIGHT)),
                    );
                }

                const flow = v2.normalize(flowDir);
                this.pushLoot(flow, this.game.lakeCurrentSpeed * dt);
                break;
            }
        }

        if (this.layer !== originalLayer) {
            this.setDirty();
        }

        if (!v2.eq(this.lastClientPos, this.pos, 0.01)) {
            this.setPartDirty();
            this.game.grid.updateObject(this);
            this.mapIndicator?.updatePosition(this.pos);
            v2.set(this.lastClientPos, this.pos);
        }

        this.game.map.clampToMapBounds(this.pos, this.rad);
        return true;
    }

    pushLoot(dir: Vec2, velocity: number): void {
        v2.set(this.vel, v2.add(this.vel, v2.mul(dir, velocity)));
    }

    override destroy() {
        super.destroy();
        this.mapIndicator?.kill();
    }
}
