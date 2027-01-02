import type { AbstractMsg, BitStream } from "./net.ts";

export class EditMsg implements AbstractMsg {
    zoomEnabled = false;
    zoom = 1;

    speedEnabled = false;
    speed = 0;

    gameSpeedEnabled = false;
    gameSpeed = 1;

    loadNewMap = false;
    newMapSeed = 0;

    spawnLootType = "";
    promoteToRole = false;
    promoteToRoleType = "";

    toggleLayer = false;

    noClip = false;
    teleportToPings = false;
    godMode = false;
    moveObjs = false;
    preventGameStart = false;

    /** the editor was just opened: health and adrenaline to 100 */
    refill = false;
    /** guns never use up their magazine (so no reloads and no ammo needed) */
    infiniteMag = false;
    /** revive times (seconds), for revives you do and for revives bots do */
    reviveTimeEnabled = false;
    playerReviveTime = 8;
    botReviveTime = 8;
    /** 0..1: that part of all damage taken is healed straight back, and you can't be killed while it's above 0 */
    damageReduction = 0;
    /** a new IR strobe after every one thrown */
    autoFillStrobe = false;
    /** seconds from throwing a strobe to the airstrike */
    strikeDelayEnabled = false;
    strikeDelay = 3;
    /** every tree's health (100 to 1000000), set when this is turned on */
    treeHealthEnabled = false;
    treeHealth = 100;
    /** how fast loot drifts around lakes */
    lakeCurrentEnabled = false;
    lakeCurrent = 1;
    /** every player shows on your minimap and map, enemies too (for watching how the teams move) */
    seeAllOnMap = false;

    serialize(s: BitStream) {
        s.writeBoolean(this.zoomEnabled);
        if (this.zoomEnabled) {
            s.writeUint8(this.zoom);
        }

        s.writeBoolean(this.speedEnabled);
        if (this.speedEnabled) {
            s.writeFloat32(this.speed);
        }

        s.writeBoolean(this.gameSpeedEnabled);
        if (this.gameSpeedEnabled) {
            s.writeFloat32(this.gameSpeed);
        }

        s.writeBoolean(this.loadNewMap);
        if (this.loadNewMap) {
            s.writeUint32(this.newMapSeed);
        }

        s.writeGameType(this.spawnLootType);
        s.writeBoolean(this.promoteToRole);
        if (this.promoteToRole) {
            s.writeGameType(this.promoteToRoleType);
        }
        s.writeBoolean(this.toggleLayer);

        s.writeBoolean(this.noClip);
        s.writeBoolean(this.teleportToPings);
        s.writeBoolean(this.godMode);
        s.writeBoolean(this.moveObjs);
        s.writeBoolean(this.preventGameStart);

        s.writeBoolean(this.refill);
        s.writeBoolean(this.infiniteMag);
        s.writeBoolean(this.reviveTimeEnabled);
        if (this.reviveTimeEnabled) {
            s.writeFloat32(this.playerReviveTime);
            s.writeFloat32(this.botReviveTime);
        }
        s.writeFloat32(this.damageReduction);
        s.writeBoolean(this.autoFillStrobe);
        s.writeBoolean(this.strikeDelayEnabled);
        if (this.strikeDelayEnabled) {
            s.writeFloat32(this.strikeDelay);
        }
        s.writeBoolean(this.treeHealthEnabled);
        if (this.treeHealthEnabled) {
            s.writeUint32(this.treeHealth);
        }
        s.writeBoolean(this.lakeCurrentEnabled);
        if (this.lakeCurrentEnabled) {
            s.writeFloat32(this.lakeCurrent);
        }
        s.writeBoolean(this.seeAllOnMap);
    }

    deserialize(s: BitStream) {
        this.zoomEnabled = s.readBoolean();
        if (this.zoomEnabled) {
            this.zoom = s.readUint8();
        }

        this.speedEnabled = s.readBoolean();
        if (this.speedEnabled) {
            this.speed = s.readFloat32();
        }

        this.gameSpeedEnabled = s.readBoolean();
        if (this.gameSpeedEnabled) {
            this.gameSpeed = s.readFloat32();
        }

        this.loadNewMap = s.readBoolean();
        if (this.loadNewMap) {
            this.newMapSeed = s.readUint32();
        }

        this.spawnLootType = s.readGameType();
        this.promoteToRole = s.readBoolean();
        if (this.promoteToRole) {
            this.promoteToRoleType = s.readGameType();
        }
        this.toggleLayer = s.readBoolean();

        this.noClip = s.readBoolean();
        this.teleportToPings = s.readBoolean();
        this.godMode = s.readBoolean();
        this.moveObjs = s.readBoolean();
        this.preventGameStart = s.readBoolean();

        this.refill = s.readBoolean();
        this.infiniteMag = s.readBoolean();
        this.reviveTimeEnabled = s.readBoolean();
        if (this.reviveTimeEnabled) {
            this.playerReviveTime = s.readFloat32();
            this.botReviveTime = s.readFloat32();
        }
        this.damageReduction = s.readFloat32();
        this.autoFillStrobe = s.readBoolean();
        this.strikeDelayEnabled = s.readBoolean();
        if (this.strikeDelayEnabled) {
            this.strikeDelay = s.readFloat32();
        }
        this.treeHealthEnabled = s.readBoolean();
        if (this.treeHealthEnabled) {
            this.treeHealth = s.readUint32();
        }
        this.lakeCurrentEnabled = s.readBoolean();
        if (this.lakeCurrentEnabled) {
            this.lakeCurrent = s.readFloat32();
        }
        this.seeAllOnMap = s.readBoolean();
    }
}
