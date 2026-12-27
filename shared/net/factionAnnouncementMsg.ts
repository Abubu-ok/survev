import type { AbstractMsg, BitStream } from "./net.ts";

export class FactionAnnouncementMsg implements AbstractMsg {
    playerId = 0;
    killerId = 0;
    role = "";
    faction = "";
    assigned = false;
    killed = false;
    teamAliveCounts: number[] = [];

    serialize(s: BitStream) {
        /* STRIP_FROM_PROD_CLIENT:START */
        s.writeUint16(this.playerId);
        s.writeUint16(this.killerId);
        s.writeGameType(this.role);
        s.writeGameType(this.faction);
        s.writeBoolean(this.assigned);
        s.writeBoolean(this.killed);
        s.writeArray(this.teamAliveCounts, 8, (count) => {
            s.writeUint16(count);
        });
        /* STRIP_FROM_PROD_CLIENT:END */
    }

    deserialize(s: BitStream) {
        this.playerId = s.readUint16();
        this.killerId = s.readUint16();
        this.role = s.readGameType();
        this.faction = s.readGameType();
        this.assigned = s.readBoolean();
        this.killed = s.readBoolean();
        this.teamAliveCounts = s.readArray(8, () => {
            return s.readUint16();
        });
    }
}
