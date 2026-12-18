// Runs a full server-side Game inside a Web Worker so the game can be played
// without any backend, against bots. Talks to the page through WorkerConnection.

import { Config } from "../../../server/src/config.ts";
import type { Client } from "../../../server/src/game/client.ts";
import { Game } from "../../../server/src/game/game.ts";
import { ClientSocket } from "../../../server/src/game/socket.ts";
import { type MapDefKey, MapDefs } from "../../../shared/defs/mapDefs.ts";
import type { TeamMode } from "../../../shared/gameConfig.ts";
import type { GameWsDisconnectReason } from "../../../shared/types/api.ts";
import { balancedBotLevel, customPlacer, OfflineBotManager } from "./offlineBots.ts";
import { BALANCED_BOT_LEVEL } from "./offlineModes.ts";
import type { BotPlan, CustomBot, OfflineFromWorker, OfflineToWorker } from "./workerConnection.ts";

function post(msg: OfflineFromWorker, transfer: Transferable[] = []) {
    (self as unknown as Worker).postMessage(msg, transfer);
}

class WorkerSocket extends ClientSocket<Client> {
    _closed = false;

    ip(): string {
        return "127.0.0.1";
    }

    closed(): boolean {
        return this._closed;
    }

    send(data: Uint8Array<ArrayBuffer>): void {
        if (this._closed) return;
        // copy since the server reuses its stream buffers
        const buf = data.slice().buffer;
        post({ type: "data", data: buf }, [buf]);
    }

    close(reason?: GameWsDisconnectReason): void {
        if (this._closed) return;
        this._closed = true;
        post({ type: "close", reason: reason ?? "" });
    }
}

let game: Game | undefined;
let bots: OfflineBotManager | undefined;
let botCount = 0;
let balanced = false;
let customBots: CustomBot[] = [];
let plan: BotPlan | undefined;
let botLevel = 5;
let playerJoined = false;
const socket = new WorkerSocket();

let timer: ReturnType<typeof setTimeout> | undefined;

/** time between updates sent to the page (33 a second, like the real server) */
const SYNC_MS = 1000 / Config.netSyncTps;
/** running at double rate, drop to one tick per update when ticks take more than this share of the time... */
const BUSY = 0.5;
/** ...and go back up when one tick per update takes less than this (double rate would then stay below BUSY) */
const IDLE = 0.2;

/**
 * Runs the match. Ticks and updates to the page share one clock: each update goes out right after a tick, so what
 * the page draws always moved on by the same amount (on separate timers they drift in and out of step, which looks
 * like stutter). Normally two ticks per update; only one in big matches or when this computer can't keep up. The
 * game goes by the time that really passed, so its speed stays the same either way.
 */
function startLoop(players: number) {
    const big = players > 100;
    let ticksPerSync = big ? 1 : 2;
    let tick = 0;
    let load = 0;
    let checkAt = performance.now() + 3000;
    let last = performance.now();
    let next = last;
    const saveBots = () => {
        if (bots) {
            const period = SYNC_MS / ticksPerSync;
            bots.eco = { step: big ? 0.055 : 0.03, think: big ? 1.5 : 1, budget: period * 0.35, maxWait: 0.15 };
        }
    };
    saveBots();
    const step = () => {
        if (!game || game.stopped) return;
        const now = performance.now();
        // a bit early or late is fine: keep to the schedule, unless we've fallen well behind it
        const period = SYNC_MS / ticksPerSync;
        next = Math.max(next + period, now + 1);
        if (next > now + period) next = now + period;
        timer = setTimeout(step, next - now);

        const dt = Math.min((now - last) / 1000, 1 / 8);
        last = now;
        bots?.update(dt);
        game.update(dt);
        if (game.stopped) {
            socket.close();
            shutdown();
            return;
        }
        if (++tick >= ticksPerSync) {
            tick = 0;
            game.netSync();
        }

        // how much of the time goes into ticking, over the last second or so
        load += ((performance.now() - now) / period - load) * Math.min(dt, 1);
        if (!big && now > checkAt) {
            const want = ticksPerSync === 2 ? (load > BUSY ? 1 : 2) : load < IDLE ? 2 : 1;
            if (want !== ticksPerSync) {
                ticksPerSync = want;
                saveBots();
                load *= want === 2 ? 2 : 0.5;
                tick = 0;
                checkAt = now + 5000;
            }
        }
    };
    timer = setTimeout(step, 0);
}

function shutdown() {
    clearTimeout(timer);
    if (game && !game.stopped) game.stop();
}

self.onmessage = (e: MessageEvent<OfflineToWorker>) => {
    const msg = e.data;
    switch (msg.type) {
        case "create": {
            if (game) return;
            const createStart = performance.now();
            // let bot matches go past the map's normal player limit (e.g. 100 for 25v25v25v25).
            // the worker has its own copy of the map defs, so this only affects this match
            const mapDef = MapDefs[msg.mapName as MapDefKey];
            if (mapDef && msg.botCount + 1 > mapDef.gameMode.maxPlayers) {
                mapDef.gameMode.maxPlayers = msg.botCount + 1;
            }
            game = new Game(`offline-${Date.now().toString(16)}`, {
                teamMode: msg.teamMode as TeamMode,
                mapName: msg.mapName as MapDefKey,
            });
            game.playerLoadout = msg.botLoadoutPlayer ?? [];
            game.botLoadout = msg.botLoadoutBot ?? [];
            console.log(
                `[offline] created ${msg.mapName} game (${msg.botCount} bots, level ${msg.botLevel}) in ${
                    Math.round(performance.now() - createStart)
                }ms`,
            );
            botCount = msg.botCount;
            customBots = msg.customBots ?? [];
            plan = msg.plan;
            botLevel = msg.botLevel;
            // offline matches add their own bots; the multiplayer lobby filler stays off
            game.botFiller = undefined;
            balanced = msg.botLevel === BALANCED_BOT_LEVEL;
            bots = new OfflineBotManager(game, balanced ? 5 : msg.botLevel);

            game.joinTokens.set(msg.joinToken, {
                type: "join",
                expiresAt: Number.MAX_SAFE_INTEGER,
                data: {
                    userId: null,
                    findGameIp: "127.0.0.1",
                    groupData: { autoFill: true, playerCount: 1, groupHashToJoin: "" },
                },
            });

            startLoop(msg.botCount + 1);

            post({ type: "open" });
            break;
        }
        case "data": {
            if (!game) return;
            game.clientBarn.handleMsg(msg.data, socket);
            // add bots once the human has joined so everyone spawns together
            if (!playerJoined && socket.getUserData()) {
                playerJoined = true;
                const botsStart = performance.now();
                // the home page setting counts for the whole match, not just the human
                if (bots) bots.buffedRoles = !!socket.getUserData()?.player?.buffedRoles;
                // the player's own bots first (named, and at their own level if they picked one), then the rest
                const matchLevel = () => (balanced ? balancedBotLevel() : botLevel);
                const place = customPlacer(game, socket.getUserData()?.player);
                customBots.slice(0, botCount).forEach((c, i) => {
                    if (!game?.canJoin) return;
                    bots?.addBot(c.name, plan?.custom[i] ?? (c.level || matchLevel()), place(c.team));
                });
                if (bots) bots.takenNames = new Set(customBots.map((c) => c.name.toLowerCase()));
                if (plan) {
                    // the level boxes: exactly that many of each level
                    const rest = plan.rest.slice();
                    bots?.addBots(rest.length, () => rest.pop() ?? 5);
                } else {
                    bots?.addBots(Math.max(0, botCount - customBots.length), balanced ? balancedBotLevel : undefined);
                }
                console.log(
                    `[offline] added ${bots?.bots.length} bots in ${Math.round(performance.now() - botsStart)}ms`,
                );
            }
            break;
        }
        case "takeover": {
            const client = socket.getUserData();
            if (!game || !bots || !client) return;
            const player = bots.takeOver(client, msg.playerId);
            if (player) post({ type: "takeover", playerId: player.__id });
            break;
        }
        case "close": {
            if (game && !socket._closed) {
                socket._closed = true;
                game.clientBarn.handleSocketClose(socket);
            }
            shutdown();
            break;
        }
    }
};
