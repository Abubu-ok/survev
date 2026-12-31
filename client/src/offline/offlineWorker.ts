// Runs a full server-side Game inside a Web Worker so the game can be played
// without any backend, against bots. Talks to the page through WorkerConnection.
// A game someone hosts for their friends runs here too: the page passes each person's messages along
// (`conn` tells them apart: 0 is the person whose page this is, see client/src/host/).

import { Config } from "../../../server/src/config.ts";
import type { Client } from "../../../server/src/game/client.ts";
import { Game } from "../../../server/src/game/game.ts";
import { ClientSocket } from "../../../server/src/game/socket.ts";
import { type MapDefKey, MapDefs } from "../../../shared/defs/mapDefs.ts";
import type { TeamMode } from "../../../shared/gameConfig.ts";
import type { GameWsDisconnectReason } from "../../../shared/types/api.ts";
import {
    type Arrival,
    arrivalTime,
    balancedBotLevel,
    customPlacer,
    JOIN_SPREAD,
    OfflineBotManager,
} from "./offlineBots.ts";
import { BALANCED_BOT_LEVEL } from "./offlineModes.ts";
import {
    type BotPlan,
    CUSTOM_TEAM,
    type CustomBot,
    type HostedSetup,
    type OfflineFromWorker,
    type OfflineToWorker,
} from "./workerConnection.ts";

function post(msg: OfflineFromWorker, transfer: Transferable[] = []) {
    (self as unknown as Worker).postMessage(msg, transfer);
}

class WorkerSocket extends ClientSocket<Client> {
    _closed = false;

    constructor(readonly conn = 0) {
        super();
    }

    ip(): string {
        return this.conn ? `peer-${this.conn}` : "127.0.0.1";
    }

    closed(): boolean {
        return this._closed;
    }

    send(data: Uint8Array<ArrayBuffer>): void {
        if (this._closed) return;
        // copy since the server reuses its stream buffers
        const buf = data.slice().buffer;
        post({ type: "data", data: buf, conn: this.conn }, [buf]);
    }

    close(reason?: GameWsDisconnectReason): void {
        if (this._closed) return;
        this._closed = true;
        post({ type: "close", reason: reason ?? "", conn: this.conn });
    }
}

let game: Game | undefined;
let bots: OfflineBotManager | undefined;
let botCount = 0;
let balanced = false;
let customBots: CustomBot[] = [];
let plan: BotPlan | undefined;
let botLevel = 5;
/** every bot comes in when the match opens (the "Spawn All at Once" box) */
let spawnAll = false;
let playerJoined = false;
/** the page's person is only watching (no player of their own) */
let watching = false;
const socket = new WorkerSocket();
/** everyone playing: the page's own person (0) and, in a hosted game, each guest by their number */
const sockets = new Map<number, WorkerSocket>([[0, socket]]);
/** a hosted game: who's coming, and whether bots were added yet */
let hosted: HostedSetup | undefined;
let botsAdded = false;
let botsTimer: ReturnType<typeof setTimeout> | undefined;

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
    // still too busy at one tick per update (a slow phone): bots nobody can see go easy like in big matches, until
    // there's room to go back to two ticks
    let strained = false;
    let tick = 0;
    let load = 0;
    let checkAt = performance.now() + 3000;
    let last = performance.now();
    let next = last;
    const saveBots = () => {
        if (bots) {
            const period = SYNC_MS / ticksPerSync;
            const lean = big || strained;
            // bots people can see step once per update to the page (it can't show more than that, and the game's
            // balance was tuned at that rate): with two ticks per update, half of them go on each tick
            const seenStep = (SYNC_MS / 1000) * 0.8;
            bots.eco = {
                step: lean ? 0.055 : 0.03,
                seenStep,
                think: lean ? 1.5 : 1,
                budget: period * 0.35,
                maxWait: 0.15,
            };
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
                strained &&= want === 1;
                saveBots();
                load *= want === 2 ? 2 : 0.5;
                tick = 0;
                checkAt = now + 5000;
            } else if (ticksPerSync === 1 && !strained && load > BUSY) {
                strained = true;
                saveBots();
                checkAt = now + 5000;
            }
        }
    };
    timer = setTimeout(step, 0);
}

function shutdown() {
    clearTimeout(timer);
    clearTimeout(botsTimer);
    if (game && !game.stopped) game.stop();
    for (const s of sockets.values()) s.close();
    post({ type: "ended" });
}

/**
 * The page's own person and their bots (offline), or everyone who's in once all have arrived (hosted). Bots don't all
 * appear at once: about 20 are there at the start and the rest come in over the first 55 seconds or so, like people
 * joining a match (see queueBots). The player's own squadmates come with them, and each of the player's numbered
 * squads arrives together. With spawnAll they're all there from the start.
 */
function addBots() {
    if (!game || !bots || botsAdded) return;
    botsAdded = true;
    clearTimeout(botsTimer);
    const botsStart = performance.now();
    const human = socket.getUserData()?.player
        ?? [...sockets.values()].find((s) => s.getUserData())?.getUserData()?.player;
    // the home page setting counts for the whole match, not just the human
    bots.buffedRoles = !!human?.buffedRoles;
    // the player's own bots first (named, and at their own level if they picked one), then the rest
    const matchLevel = () => (balanced ? balancedBotLevel() : botLevel);
    const place = customPlacer(game, human, botCount + Math.max(1, sockets.size));
    const parties = new Map<number, Arrival[]>();
    customBots.slice(0, botCount).forEach((c, i) => {
        const arrival: Arrival = {
            name: c.name,
            level: plan?.custom[i] ?? (c.level || matchLevel()),
            place: () => place(c.team),
        };
        // (with us, or in one of our numbered squads: together. Anywhere else: on their own)
        const key = c.team === CUSTOM_TEAM.mine || c.team > 0 ? c.team : 1000 + i;
        parties.set(key, [...(parties.get(key) ?? []), arrival]);
    });
    for (const [key, party] of parties) {
        bots.queueParty(key === CUSTOM_TEAM.mine || spawnAll ? 0 : arrivalTime(), party);
    }
    // (a spread of 0: every arrival time is now)
    const spread = spawnAll ? 0 : JOIN_SPREAD;
    bots.takenNames = new Set(customBots.map((c) => c.name.toLowerCase()));
    if (plan) {
        // the level boxes: exactly that many of each level
        const rest = plan.rest.slice();
        bots.queueBots(rest.length, () => rest.pop() ?? 5, spread);
    } else {
        bots.queueBots(Math.max(0, botCount - customBots.length), balanced ? balancedBotLevel : undefined, spread);
    }
    // the ones already there come in now, so they spawn with us
    bots.admit(0);
    console.log(
        `[offline] ${bots.bots.length} bots in, ${bots.arriving} on the way (${
            Math.round(performance.now() - botsStart)
        }ms)`,
    );
}

/**
 * Hosted: the join tokens, one per person, sorted onto the sides the host picked. People given the same team share
 * one entry, so the first to arrive makes the squad and the rest join it (and its seats are kept for them).
 */
function addHostedTokens(g: Game, setup: HostedSetup) {
    const faction = g.map.factionMode;
    const shared = new Map<number, Game["joinTokens"] extends Map<string, infer T> ? T : never>();
    for (const p of setup.players) {
        const team = Math.max(0, Math.floor(p.team || 0));
        let entry = team ? shared.get(team) : undefined;
        if (!entry) {
            const together = setup.players.filter((o) => team && o.team === team).length;
            entry = {
                type: "join",
                expiresAt: Number.MAX_SAFE_INTEGER,
                data: {
                    userId: null,
                    findGameIp: `peer-${p.conn}`,
                    groupData: {
                        // picked squads take bots only if the host said so; "auto" people fill up like anyone
                        autoFill: !team || faction || setup.fillSquads,
                        playerCount: Math.max(1, Math.min(together, g.teamMode)),
                        groupHashToJoin: "",
                        teamId: faction && team ? team : undefined,
                    },
                },
            };
            if (team) shared.set(team, entry);
        }
        g.joinTokens.set(p.joinToken, entry);
    }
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
            const people = msg.hosted?.players.length ?? 1;
            if (mapDef && msg.botCount + people > mapDef.gameMode.maxPlayers) {
                mapDef.gameMode.maxPlayers = msg.botCount + people;
            }
            game = new Game(`${msg.hosted ? "hosted" : "offline"}-${Date.now().toString(16)}`, {
                teamMode: msg.teamMode as TeamMode,
                mapName: msg.mapName as MapDefKey,
                gearedStart: !!msg.gearedStart,
                loadouts: msg.loadouts,
            });
            console.log(
                `[offline] created ${msg.mapName} game (${msg.botCount} ${
                    msg.probability ? "probability " : ""
                }bots, level ${msg.botLevel}${msg.customBots?.length ? `, ${msg.customBots.length} custom` : ""}) in ${
                    Math.round(performance.now() - createStart)
                }ms`,
            );
            botCount = msg.botCount;
            customBots = msg.customBots ?? [];
            plan = msg.plan;
            botLevel = msg.botLevel;
            spawnAll = !!msg.spawnAll;
            // offline matches add their own bots; the multiplayer lobby filler stays off
            game.botFiller = undefined;
            // the whole match is kept, for the page to save as a replay when it stops
            game.keepReplay = true;
            game.saveReplay = (replay) => {
                const playerId = watching ? 0 : (socket.getUserData()?.player?.__id ?? 0);
                post({ type: "replay", data: replay.buffer, playerId }, [replay.buffer]);
            };
            balanced = msg.botLevel === BALANCED_BOT_LEVEL;
            bots = new OfflineBotManager(game, balanced ? 5 : msg.botLevel);
            bots.probability = !!msg.probability;

            hosted = msg.hosted;
            watching = !!msg.spectate && !hosted;
            if (hosted) {
                addHostedTokens(game, hosted);
            } else if (watching) {
                // only watching: the bots come in now, and whoever's alive when the page joins is watched first
                game.joinTokens.set(msg.joinToken, {
                    type: "spectate",
                    expiresAt: Number.MAX_SAFE_INTEGER,
                    data: { playerId: 0, specAnon: false, noSpecCooldown: true },
                });
                playerJoined = true;
                addBots();
            } else {
                game.joinTokens.set(msg.joinToken, {
                    type: "join",
                    expiresAt: Number.MAX_SAFE_INTEGER,
                    data: {
                        userId: null,
                        findGameIp: "127.0.0.1",
                        groupData: { autoFill: true, playerCount: 1, groupHashToJoin: "" },
                    },
                });
            }

            startLoop(msg.botCount + people);

            post({ type: "open" });
            break;
        }
        case "data": {
            if (!game) return;
            const conn = msg.conn ?? 0;
            let s = sockets.get(conn);
            if (!s) {
                // (a guest's first message: only people the host started the match with get in)
                if (!hosted?.players.some((p) => p.conn === conn)) return;
                s = new WorkerSocket(conn);
                sockets.set(conn, s);
            }
            if (s._closed) return;
            if (watching && !s.getUserData()) {
                const token = [...game.joinTokens.values()].find((t) => t.type === "spectate");
                const alive = game.playerBarn.livingPlayers;
                if (token?.type === "spectate" && alive.length) {
                    token.data.playerId = alive[Math.floor(Math.random() * alive.length)].__id;
                }
            }
            const wasIn = !!s.getUserData();
            game.clientBarn.handleMsg(msg.data, s);
            const player = s.getUserData()?.player;
            if (hosted && !wasIn && player) {
                console.log(`[hosted] ${player.name} joined: side ${player.teamId}, squad ${player.groupId}`);
            }
            if (botsAdded || !s.getUserData()) return;
            if (!hosted) {
                // add bots once the human has joined so everyone spawns together
                if (!playerJoined) {
                    playerJoined = true;
                    addBots();
                }
                return;
            }
            // hosted: once everyone's in (or after a few seconds, in case someone's connection dropped)
            const joined = hosted.players.filter((p) => sockets.get(p.conn)?.getUserData()).length;
            if (joined >= hosted.players.length) addBots();
            else botsTimer ??= setTimeout(addBots, 6000);
            break;
        }
        case "takeover": {
            const client = sockets.get(msg.conn ?? 0)?.getUserData();
            if (!game || !bots || !client) return;
            const player = bots.takeOver(client, msg.playerId);
            if (player) post({ type: "takeover", playerId: player.__id, conn: msg.conn ?? 0 });
            break;
        }
        case "close": {
            const conns = msg.conn === undefined ? [...sockets.keys()] : [msg.conn];
            for (const conn of conns) {
                const s = sockets.get(conn);
                if (game && s && !s._closed) {
                    s._closed = true;
                    game.clientBarn.handleSocketClose(s);
                }
            }
            // offline, or a hosted match everybody has left: that's the end of it
            const anyone = hosted && [...sockets.values()].some((s) => !s._closed);
            if (msg.conn === undefined || !anyone) shutdown();
            break;
        }
    }
};
