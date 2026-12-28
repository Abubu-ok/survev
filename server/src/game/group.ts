import { GameConfig } from "../../../shared/gameConfig.ts";
import { util } from "../../../shared/utils/util.ts";
import type { Vec2 } from "../../../shared/utils/v2.ts";
import type { Game } from "./game.ts";
import type { Player } from "./objects/player.ts";

class BasePlayerGroup {
    id: number;

    /**
     * Duos and squads use groups, faction mode uses teams
     */
    type: "group" | "team";

    players: Player[] = [];
    livingPlayers: Player[] = [];

    allDeadOrDisconnected = true; // only set to false when first player is added to the group

    constructor(id: number, type: BasePlayerGroup["type"]) {
        this.id = id;
        this.type = type;
    }

    checkPlayers(): void {
        this.livingPlayers = this.players.filter((p) => !p.dead);
        this.allDeadOrDisconnected = this.players.every((p) => p.dead || p.disconnected);
    }

    addPlayer(player: Player) {
        player[`${this.type}Id`] = this.id;
        (player[this.type] as BasePlayerGroup) = this;

        this.players.push(player);
        this.livingPlayers.push(player);
        this.allDeadOrDisconnected = false;
        this.checkPlayers();
    }

    removePlayer(player: Player) {
        util.removeFrom(this.players, player);
        this.checkPlayers();
    }

    /**
     * true if all teammates besides the passed in player are dead
     * also if player is solo queuing, all teammates are "dead" by default
     */
    checkAllDeadOrDisconnected(player: Player) {
        const alivePlayers = !this.players.some(
            (p) => !p.dead && !p.disconnected && p !== player,
        );
        return alivePlayers;
    }

    killAllDowned() {
        for (const p of this.players) {
            if (p.dead) continue;
            if (!p.downed) continue;
            p.kill({
                damageType: GameConfig.DamageType.Bleeding,
                dir: p.dir,
                source: p.downedBy,
            });
        }
    }

    /**
     * true if all ALIVE teammates besides the passed in player are downed
     */
    checkAllDowned(player: Player) {
        for (const p of this.players) {
            if (p === player) continue;
            if (p.downed) continue;
            if (p.dead) continue;
            if (p.disconnected) continue;
            return false;
        }
        return true;
    }

    /**
     * checks if any players in the group have the self revive perk
     * @returns true if any players in the group have the self revive perk
     */
    checkSelfRevive() {
        for (const p of this.livingPlayers) {
            if (p.disconnected) continue;
            if (p.hasPerk("self_revive")) {
                return true;
            }
        }
        return false;
    }
}

export class Group extends BasePlayerGroup {
    hash: string;

    autoFill: boolean;

    maxPlayers: number;
    reservedSlots = 0;

    /**
     * We update the group spawn position (where new teammates will spawn) to the leader position
     * Every 1 second if the leader is on a valid spawn position (e.g not inside a building etc)
     */
    spawnPositionTicker = 0;
    spawnPosition?: Vec2;

    constructor(hash: string, groupId: number, autoFill: boolean, maxPlayers: number) {
        super(groupId, "group");
        this.hash = hash;
        this.autoFill = autoFill;
        this.maxPlayers = maxPlayers;
    }

    canJoin(players: number) {
        return (
            this.maxPlayers - this.reservedSlots - players >= 0
            && !this.allDeadOrDisconnected
        );
    }
}

export class Team extends BasePlayerGroup {
    /** even if leader becomes lone survivr, this variable remains unchanged since it's used for gameover msgs */
    leader?: Player;
    isLastManApplied = false;
    isCaptainApplied = false;

    game: Game;

    constructor(game: Game, teamId: number) {
        super(teamId, "team");
        this.game = game;
    }

    getGroups(): Group[] {
        return this.game.playerBarn.groups.filter((g) => g.players[0].teamId == this.id);
    }

    checkAndApplyLastMan() {
        if (this.isLastManApplied) return;

        const playersToPromote = this.livingPlayers.filter(
            (p) => !p.downed && !p.disconnected,
        );

        if (playersToPromote.length > 2 || this.game.canJoin) return;

        // everyone left becomes the Lone Survivr, except that one of two can be the Lone Nukr instead. That's opt-in
        // (the "Paramedic, Nukr + Flag Man" box on the home page): only people who ticked it, and bots if anyone in the match did.
        // A grenadier already lives off explosives, so they go first; otherwise it's picked at random
        let nukr: Player | undefined;
        if (playersToPromote.length === 2) {
            const anyoneWants = this.game.playerBarn.players.some((p) => !p.bot && p.wantsRole("lone_nukr"));
            const willing = playersToPromote.filter((p) => p.bot ? anyoneWants : p.wantsRole("lone_nukr"));
            const grenadiers = willing.filter((p) => p.role === "grenadier");
            const pool = grenadiers.length ? grenadiers : willing;
            if (pool.length) nukr = util.randomItem(pool);
        }
        // on maps with Supernova's Hyperpowered Lone Survivr (Potato 50v50), one of the Lone Survivrs gets that instead
        const hyper = this.game.map.mapDef.gameMode.hasHyperpoweredLastMan
            ? util.randomItem(playersToPromote.filter((p) => p !== nukr))
            : undefined;
        for (const player of playersToPromote) {
            player.promoteToRole(
                player === nukr ? "lone_nukr" : player === hyper ? "last_man_hyperpowered" : "last_man",
            );
        }
        this.isLastManApplied = true;
    }

    checkAndApplyCaptain() {
        if (this.isCaptainApplied) return;

        const leaderAlive = this.livingPlayers.find(
            (p) => !p.disconnected && p.role === "leader",
        );
        if (leaderAlive) return;

        const lieutenant = this.livingPlayers.find(
            (p) => !p.downed && !p.disconnected && p.role === "lieutenant",
        );
        if (lieutenant) {
            lieutenant.promoteToRole("captain");
            this.isCaptainApplied = true;
        }
    }
}
