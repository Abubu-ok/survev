import { v2, type Vec2 } from "../utils/v2.ts";
import type { AbstractMsg, BitStream } from "./net.ts";

/** How close in and how far out a free camera goes (the radius it sees; a 1x scope is 28, a 15x 104). */
export const FREECAM_MIN_ZOOM = 12;
export const FREECAM_MAX_ZOOM = 140;

export enum SpectateAction {
    None,
    Begin,
    Next,
    Prev,
    /** free camera: where it is now and how far it sees (sent while it moves) */
    Freecam,
    /** back to following a player */
    FreecamEnd,
}

export class SpectateMsg implements AbstractMsg {
    action: SpectateAction = SpectateAction.None;
    /** Freecam: the camera's position, and its zoom (the radius it sees, like a scope's) */
    camPos: Vec2 = v2.create(0, 0);
    camZoom = 0;

    serialize(s: BitStream) {
        s.writeUint8(this.action);
        if (this.action === SpectateAction.Freecam) {
            s.writeVec32(this.camPos);
            s.writeFloat32(this.camZoom);
        }
    }

    deserialize(s: BitStream) {
        this.action = s.readUint8();
        if (this.action === SpectateAction.Freecam) {
            this.camPos = s.readVec32();
            this.camZoom = s.readFloat32();
        }
    }
}
