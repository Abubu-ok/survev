import { balancedBotLevel, JOIN_SPREAD, OfflineBotManager } from "../../../client/src/offline/offlineBots.ts";
import { Config } from "../config.ts";
import type { Game } from "./game.ts";

/** Bots think at most this often; a real client's inputs don't arrive faster than the net sync rate either. */
const BOT_THINK_HZ = 33;

/**
 * Fills a multiplayer lobby with bots (for maps with `gameMode.botFill`).
 * Once the first real player has been in the match for `delay` seconds, it
 * tops the match up to `fillTo` players (the map's player limit if unset) with bots, who come in over the
 * following seconds like people joining, not all at once (while the match still takes players). `level` is
 * either one level for every bot or "balanced" (a spread of levels centred on 5). The bots are the
 * same ones the offline mode uses. If every real player leaves, the match is ended instead of
 * running on for bots alone.
 */
export class BotFiller {
    bots?: OfflineBotManager;
    filled = false;

    private waited = 0;
    private noHumansFor = 0;
    private thinkDt = 0;

    constructor(
        readonly game: Game,
        readonly delay: number,
        readonly level: number | "balanced",
        readonly fillTo?: number,
    ) {}

    /** Returns true if it ended the game. */
    update(dt: number): boolean {
        const game = this.game;
        if (!this.filled) {
            const humans = game.playerBarn.players.length;
            if (humans === 0) return false;
            // counts from the first player joining; later joiners don't restart it
            this.waited += dt;
            if (this.waited < this.delay || !game.canJoin) return false;

            const target = Math.min(this.fillTo ?? Infinity, game.map.mapDef.gameMode.maxPlayers);
            const cap = (game.map.factionMode ? Config.botFillMaxFaction : undefined) ?? Config.botFillMax;
            const free = Math.min(target - game.aliveCount, cap ?? Infinity);
            this.filled = true;
            if (free <= 0) return false;
            const balanced = this.level === "balanced";
            this.bots = new OfflineBotManager(game, balanced ? 5 : (this.level as number));
            // the bot logic tells bots and people apart with this flag (normally only set in debug builds)
            this.bots.flagBots = true;
            // (joining closes a minute after the start: everyone's in a little before that)
            const spread = Math.max(0, Math.min(JOIN_SPREAD, 58 - game.startedTime));
            this.bots.queueBots(free, balanced ? balancedBotLevel : undefined, spread);
            this.bots.admit(0);
            game.logger.info(`Filling the lobby with ${free} bots over ${Math.round(spread)}s (${humans} players)`);
            return false;
        }

        // at the server's 100 tps the bot AI would be half the CPU, so it runs at most BOT_THINK_HZ
        this.thinkDt += dt;
        if (this.bots && this.thinkDt >= 1 / BOT_THINK_HZ - 1e-6) {
            this.bots.update(this.thinkDt);
            this.thinkDt = 0;
        }

        this.noHumansFor = game.clientBarn.humanCount > 0 ? 0 : this.noHumansFor + dt;
        if (this.noHumansFor > 30 && !game.over) {
            game.logger.info("No players left, only bots: ending the game");
            game.over = true;
            game.stop();
            return true;
        }
        return false;
    }
}
