import { type AbstractMsg, type BitStream, Constants } from "./net.ts";

export class JoinMsg implements AbstractMsg {
    protocol = 0;
    joinToken = "";
    name = "";
    useTouch = false;
    isMobile = false;
    /** PC setting: automatically pick up loot and interact with nearby doors */
    autoLoot = false;
    /** PC setting: holding fire repeats semi-auto guns */
    autoFire = false;
    bot = false;
    /** home page setting: get the stronger Lone Survivr perks when promoted */
    buffedRoles = false;
    /** "Paramedic + Nukr" on the home page: may be promoted to paramedic or Lone Nukr */
    paramedicRole = false;
    loadout = {
        outfit: "",
        melee: "",
        heal: "",
        boost: "",
        emotes: [] as string[],
    };

    serialize(s: BitStream) {
        // NEVER PUT THIS ANYWHERE ELSE OR CHANGE ITS SIZE!!
        // PROTOCOL VERSION SHOULD ALWAYS BE THE FIRST WITH THE SAME SIZE TO NOT BREAK OLD CLIENTS!!
        s.writeUint32(this.protocol);
        s.writeString(this.joinToken);

        s.writeString(this.name, Constants.PlayerNameMaxLen);
        s.writeBoolean(this.useTouch);
        s.writeBoolean(this.isMobile);
        s.writeBoolean(this.autoLoot);
        s.writeBoolean(this.autoFire);
        s.writeBoolean(this.bot);
        s.writeBoolean(this.buffedRoles);
        s.writeBoolean(this.paramedicRole);

        s.writeGameType(this.loadout.outfit);
        s.writeGameType(this.loadout.melee);
        s.writeGameType(this.loadout.heal);
        s.writeGameType(this.loadout.boost);

        s.writeArray(this.loadout.emotes, 8, (emote) => {
            s.writeGameType(emote);
        });
    }

    deserialize(s: BitStream) {
        this.protocol = s.readUint32();
        this.joinToken = s.readString();

        this.name = s.readString(Constants.PlayerNameMaxLen);
        this.useTouch = s.readBoolean();
        this.isMobile = s.readBoolean();
        this.autoLoot = s.readBoolean();
        this.autoFire = s.readBoolean();
        this.bot = s.readBoolean();
        this.buffedRoles = s.readBoolean();
        this.paramedicRole = s.readBoolean();

        this.loadout.outfit = s.readGameType();
        this.loadout.melee = s.readGameType();
        this.loadout.heal = s.readGameType();
        this.loadout.boost = s.readGameType();

        this.loadout.emotes = s.readArray(8, () => {
            return s.readGameType();
        });
    }
}
