// Games people host for their friends. The match runs in the host's browser (the same worker as bot matches,
// see offline/offlineWorker.ts); guests join with a code and their game data goes back and forth over a
// PeerLink. The host picks the mode, the bots, each person's team, and when to start.

import { type MapDefKey, MapDefs } from "../../../shared/defs/mapDefs.ts";
import { Connection, ConnectionState } from "../../../shared/net/connection.ts";
import type { MatchLoadouts } from "../../../shared/utils/matchLoadout.ts";
import { BALANCED_BOT_LEVEL, MAX_MATCH_PLAYERS, resolveBotMode, shownBotPick } from "../offline/offlineModes.ts";
import {
    createGameWorker,
    type CustomBot,
    type HostedSetup,
    type OfflineFromWorker,
    type OfflineToWorker,
} from "../offline/workerConnection.ts";
import { saveOfflineReplay } from "../replays/replayStorage.ts";
import { type LinkMode, PeerLink, type SignalMsg, SignalSocket } from "./peerLink.ts";

export const HOSTED_URL_PREFIX = "hosted://";

export function isHostedUrl(url: string) {
    return url.startsWith(HOSTED_URL_PREFIX);
}

/** Most people in one hosted lobby, host included. */
export const MAX_LOBBY_PLAYERS = 100;

export interface HostSettings {
    /** index into BOT_MATCH_MODES */
    modeIdx: number;
    /** solo, duo or squad (faction modes: always their own; see resolveBotMode) */
    teamMode: number;
    bots: number;
    /** 1-10, or BALANCED_BOT_LEVEL for a mix */
    botLevel: number;
    /** squads the host put people in get bots in their empty seats too */
    fillSquads: boolean;
    /** the host's Custom Bots join too (they count towards `bots`) */
    customBots: boolean;
    /** the bots are probability bots (see client/src/offline/probabilityBots.ts) */
    probability: boolean;
    /** everyone starts with level 3 armor and two random guns */
    gearedStart: boolean;
    /** the host's Loadouts (home page) are handed out 10 seconds in: theirs to the people, the bots' to the bots */
    loadouts: boolean;
    /** every bot is in from the start instead of arriving over the first minute */
    spawnAll: boolean;
}

export interface LobbyPlayer {
    /** 0 is the host */
    id: number;
    name: string;
    /** 0: auto; see teamChoices */
    team: number;
    link: LinkMode | "host";
    /** in the match that's going on */
    playing: boolean;
}

/** What everyone in the lobby sees. */
export interface LobbyState {
    code: string;
    settings: HostSettings;
    players: LobbyPlayer[];
    /** a match is going on */
    running: boolean;
}

const FACTION_NAMES = ["Red", "Blue", "Green", "Orange"];

/** The teams people can be put on in a mode: faction sides, or numbered squads. None in solo. */
export function teamChoices(set: Pick<HostSettings, "modeIdx" | "teamMode">): Array<{ value: number; label: string }> {
    const mode = resolveBotMode(set.modeIdx, set.teamMode);
    const def = MapDefs[mode.mapName as MapDefKey];
    if (def?.gameMode.factionMode) {
        const n = Math.min(def.gameMode.factions ?? 2, FACTION_NAMES.length);
        return [{ value: 0, label: "Auto" }, ...FACTION_NAMES.slice(0, n).map((label, i) => ({ value: i + 1, label }))];
    }
    if (mode.teamMode > 1) {
        const word = mode.teamMode === 2 ? "Duo" : "Squad";
        return [
            { value: 0, label: "Auto" },
            ...Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${word} ${i + 1}` })),
        ];
    }
    return [];
}

export function cleanSettings(s: Partial<HostSettings> | undefined): HostSettings {
    const pick = shownBotPick(Math.floor(Number(s?.modeIdx)), Number(s?.teamMode));
    const level = Math.round(Number(s?.botLevel));
    return {
        modeIdx: pick.modeIdx,
        teamMode: pick.teamMode,
        bots: Math.min(Math.max(0, Math.floor(Number(s?.bots) || 0)), MAX_MATCH_PLAYERS - 1),
        botLevel: level >= 1 && level <= BALANCED_BOT_LEVEL ? level : BALANCED_BOT_LEVEL,
        fillSquads: s?.fillSquads !== false,
        customBots: !!s?.customBots,
        probability: !!s?.probability,
        gearedStart: !!s?.gearedStart,
        loadouts: !!s?.loadouts,
        spawnAll: !!s?.spawnAll,
    };
}

function randomToken() {
    return `hosted-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${
        Math.random().toString(36).slice(2)
    }`;
}

/**
 * Stands in for the WebSocket to a game server: the host's own goes straight to the worker, a guest's over their
 * link to the host.
 */
export class HostedConnection extends Connection {
    private _state = ConnectionState.Connecting;

    get state() {
        return this._state;
    }

    get bufferedAmount() {
        return 0;
    }

    constructor(
        private out: (data: ArrayBuffer) => void,
        private onLeave: () => void,
    ) {
        super();
        // (the game sets its handlers right after making this)
        setTimeout(() => {
            if (this._state !== ConnectionState.Connecting) return;
            this._state = ConnectionState.Open;
            this.onOpen();
        }, 0);
    }

    receive(data: ArrayBuffer) {
        if (this._state === ConnectionState.Open) this.onMessage(data);
    }

    send(data: BufferSource) {
        if (this._state !== ConnectionState.Open) return;
        const buf = ArrayBuffer.isView(data)
            ? (data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer)
            : (data as ArrayBuffer).slice(0);
        this.out(buf);
    }

    /** The match let us go (it ended, or we were sent away). */
    finish(reason: string) {
        if (this._state === ConnectionState.Closed) return;
        this._state = ConnectionState.Closed;
        this.onClose(1000, reason);
    }

    close() {
        if (this._state === ConnectionState.Closed) return;
        this._state = ConnectionState.Closed;
        this.onLeave();
        this.onClose(1000, "");
    }
}

interface Guest {
    link: PeerLink;
    name: string;
    team: number;
    playing: boolean;
}

/** Hosting: the room, the people in it, and the match while it runs. */
export class HostSession {
    readonly isHost = true;
    signal: SignalSocket;
    code = "";
    status: "connecting" | "open" | "closed" = "connecting";
    error = "";
    guests = new Map<number, Guest>();
    hostTeam = 0;
    hostPlaying = false;
    settings: HostSettings;
    worker?: Worker;
    private local?: HostedConnection;
    private tokens = new Map<number, string>();
    onChange = () => {};

    constructor(
        private name: () => string,
        settings: Partial<HostSettings>,
        /** puts the host into the match with this join token */
        private join: (joinToken: string) => void,
        /** the host's Custom Bots list (home page) */
        private ownBots: () => CustomBot[] = () => [],
        /** the host's Loadouts (home page), if any are set */
        private ownLoadouts: () => MatchLoadouts | undefined = () => undefined,
    ) {
        this.settings = cleanSettings(settings);
        const signal = (this.signal = new SignalSocket());
        signal.onOpen = () => signal.send({ t: "host", name: this.name() });
        signal.onMsg = (msg) => this.onSignal(msg);
        signal.onBinary = (data) => {
            if (data.byteLength < 2) return;
            const id = new DataView(data).getUint16(0);
            this.guests.get(id)?.link.handleRelayBinary(data.slice(2));
        };
        signal.onClose = (reason) => {
            this.status = "closed";
            this.error = reason;
            // a match that's on carries on for whoever's connected straight to us
            for (const [id, g] of this.guests) if (g.link.mode !== "direct") this.removeGuest(id);
            this.onChange();
        };
    }

    private onSignal(msg: SignalMsg) {
        switch (msg.t) {
            case "room":
                this.code = String(msg.code);
                this.status = "open";
                this.onChange();
                break;
            case "peer": {
                const id = Number(msg.id);
                if (this.guests.size + 1 >= MAX_LOBBY_PLAYERS) {
                    this.signal.send({ t: "kick", id });
                    return;
                }
                const link = new PeerLink(id, this.signal, true);
                const guest: Guest = { link, name: String(msg.name ?? "Player"), team: 0, playing: false };
                this.guests.set(id, guest);
                link.onOpen = () => this.broadcast();
                link.onText = (m) => this.onGuestMsg(id, m);
                link.onBinary = (data) => {
                    if (this.worker && guest.playing) this.post({ type: "data", data, conn: id }, [data]);
                };
                link.onClose = () => this.removeGuest(id);
                this.onChange();
                break;
            }
            case "gone":
                this.removeGuest(Number(msg.id));
                break;
            case "from":
                this.guests.get(Number(msg.id))?.link.handleSignal(msg.data as Record<string, unknown>);
                break;
        }
    }

    private onGuestMsg(id: number, msg: Record<string, unknown>) {
        const guest = this.guests.get(id);
        if (!guest) return;
        switch (msg.type) {
            case "hello":
                guest.name = String(msg.name ?? guest.name).slice(0, 16) || guest.name;
                this.broadcast();
                break;
            case "leave-game":
                if (guest.playing) {
                    guest.playing = false;
                    if (this.worker) this.post({ type: "close", conn: id });
                    this.broadcast();
                }
                break;
        }
    }

    private removeGuest(id: number) {
        const guest = this.guests.get(id);
        if (!guest) return;
        this.guests.delete(id);
        if (guest.playing && this.worker) this.post({ type: "close", conn: id });
        guest.link.close();
        this.broadcast();
    }

    private post(msg: OfflineToWorker, transfer: Transferable[] = []) {
        this.worker?.postMessage(msg, transfer);
    }

    state(): LobbyState {
        const players: LobbyPlayer[] = [
            { id: 0, name: this.name(), team: this.hostTeam, link: "host", playing: this.hostPlaying },
        ];
        for (const [id, g] of this.guests) {
            players.push({ id, name: g.name, team: g.team, link: g.link.mode, playing: g.playing });
        }
        return { code: this.code, settings: this.settings, players, running: !!this.worker };
    }

    /** Tells every guest how the lobby looks now (and redraws ours). */
    broadcast() {
        const state = this.state();
        for (const g of this.guests.values()) g.link.sendText({ type: "lobby", state });
        this.onChange();
    }

    setSettings(s: Partial<HostSettings>) {
        const before = this.settings;
        this.settings = cleanSettings({ ...this.settings, ...s });
        // other teams in the new mode: everyone back to auto
        if (this.settings.modeIdx !== before.modeIdx || this.settings.teamMode !== before.teamMode) {
            const max = teamChoices(this.settings).length - 1;
            if (this.hostTeam > max) this.hostTeam = 0;
            for (const g of this.guests.values()) if (g.team > max) g.team = 0;
        }
        this.broadcast();
    }

    setTeam(id: number, team: number) {
        if (id === 0) this.hostTeam = team;
        else if (this.guests.has(id)) this.guests.get(id)!.team = team;
        this.broadcast();
    }

    /** Everyone shared out evenly over the sides (or squads, as few as fit everyone), in a random order. */
    randomTeams() {
        const choices = teamChoices(this.settings).filter((c) => c.value > 0);
        if (!choices.length) return;
        const ids = [0, ...this.guests.keys()];
        for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        const mode = resolveBotMode(this.settings.modeIdx, this.settings.teamMode);
        const faction = !!MapDefs[mode.mapName as MapDefKey]?.gameMode.factionMode;
        // squads: as many as it takes to seat everyone, at least two (so there's someone to fight)
        const n = faction
            ? choices.length
            : Math.min(choices.length, Math.max(2, Math.ceil(ids.length / mode.teamMode)));
        ids.forEach((id, i) => {
            const team = choices[i % n].value;
            if (id === 0) this.hostTeam = team;
            else this.guests.get(id)!.team = team;
        });
        this.broadcast();
    }

    kick(id: number) {
        if (!this.guests.has(id)) return;
        this.signal.send({ t: "kick", id });
        this.removeGuest(id);
    }

    /** Starts the match: everyone whose link is up comes in. */
    startMatch() {
        if (this.worker) return;
        const mode = resolveBotMode(this.settings.modeIdx, this.settings.teamMode);
        const teamsCount = teamChoices(this.settings).length;
        const teamOf = (t: number) => (teamsCount ? t : 0);
        this.tokens.clear();
        const players: HostedSetup["players"] = [{ conn: 0, joinToken: randomToken(), team: teamOf(this.hostTeam) }];
        for (const [id, g] of this.guests) {
            if (g.link.mode !== "direct" && g.link.mode !== "relay") continue;
            players.push({ conn: id, joinToken: randomToken(), team: teamOf(g.team) });
        }
        for (const p of players) this.tokens.set(p.conn, p.joinToken);
        // the host's own named bots count towards the bot number (and raise it if there are more of them)
        const room = MAX_MATCH_PLAYERS - players.length;
        const customBots = this.settings.customBots ? this.ownBots().slice(0, room) : [];
        const bots = Math.min(Math.max(this.settings.bots, customBots.length), room);

        const worker = (this.worker = createGameWorker("survev-hosted-game"));
        worker.onmessage = (e: MessageEvent<OfflineFromWorker>) => this.onWorkerMsg(e.data);
        worker.onerror = (e) => {
            console.error("Hosted game worker error:", e.message);
            this.endMatch("server_crashed");
        };
        this.post({
            type: "create",
            teamMode: mode.teamMode,
            mapName: mode.mapName,
            botCount: bots,
            botLevel: this.settings.botLevel,
            customBots,
            probability: this.settings.probability,
            gearedStart: this.settings.gearedStart,
            loadouts: this.settings.loadouts ? this.ownLoadouts() : undefined,
            spawnAll: this.settings.spawnAll,
            joinToken: players[0].joinToken,
            hosted: { players, fillSquads: this.settings.fillSquads },
        });
        this.broadcast();
    }

    private onWorkerMsg(msg: OfflineFromWorker) {
        switch (msg.type) {
            case "open": {
                // the map's ready: in we all go
                for (const [conn, token] of this.tokens) {
                    if (conn === 0) continue;
                    const g = this.guests.get(conn);
                    if (!g) continue;
                    g.playing = true;
                    g.link.sendText({ type: "start", joinToken: token });
                }
                this.hostPlaying = true;
                this.broadcast();
                this.join(this.tokens.get(0)!);
                break;
            }
            case "data": {
                const conn = msg.conn ?? 0;
                if (conn === 0) this.local?.receive(msg.data);
                else this.guests.get(conn)?.link.sendBinary(msg.data);
                break;
            }
            case "close": {
                const conn = msg.conn ?? 0;
                if (conn === 0) {
                    this.hostPlaying = false;
                    this.local?.finish(msg.reason);
                } else {
                    const g = this.guests.get(conn);
                    if (g?.playing) {
                        g.playing = false;
                        g.link.sendText({ type: "game-close", reason: msg.reason });
                    }
                }
                this.broadcast();
                break;
            }
            case "replay":
                // (the host keeps the match's replay, like any bot match's)
                void saveOfflineReplay(new Uint8Array(msg.data), msg.playerId);
                break;
            case "ended":
                this.endMatch("");
                break;
        }
    }

    /** Stops the match (it ended, or the host called it off); everyone's back in the lobby. */
    endMatch(reason = "host_closed") {
        if (!this.worker) return;
        this.worker.terminate();
        this.worker = undefined;
        for (const g of this.guests.values()) {
            if (!g.playing) continue;
            g.playing = false;
            g.link.sendText({ type: "game-close", reason });
        }
        this.hostPlaying = false;
        this.local?.finish(reason);
        this.local = undefined;
        this.broadcast();
    }

    /** The host's own way into the match. */
    makeConnection(): Connection {
        const conn = new HostedConnection(
            (data) => this.post({ type: "data", data, conn: 0 }, [data]),
            () => {
                this.hostPlaying = false;
                this.post({ type: "close", conn: 0 });
                this.broadcast();
            },
        );
        this.local = conn;
        return conn;
    }

    leave() {
        this.endMatch();
        for (const g of this.guests.values()) g.link.close();
        this.guests.clear();
        this.signal.close();
        this.status = "closed";
    }
}

/** Joining someone's game: the link to the host, and the lobby as they describe it. */
export class GuestSession {
    readonly isHost = false;
    signal: SignalSocket;
    link?: PeerLink;
    status: "connecting" | "linking" | "open" | "closed" = "connecting";
    error = "";
    lobby?: LobbyState;
    myId = 0;
    private conn?: HostedConnection;
    onChange = () => {};

    constructor(
        readonly code: string,
        private name: () => string,
        /** puts us into the match with this join token */
        private join: (joinToken: string) => void,
    ) {
        const signal = (this.signal = new SignalSocket());
        signal.onOpen = () => signal.send({ t: "join", code, name: this.name() });
        signal.onMsg = (msg) => {
            switch (msg.t) {
                case "joined":
                    this.myId = Number(msg.id);
                    this.status = "linking";
                    this.makeLink();
                    this.onChange();
                    break;
                case "from":
                    this.link?.handleSignal(msg.data as Record<string, unknown>);
                    break;
                case "closed":
                    this.error = "host_left";
                    break;
            }
        };
        signal.onBinary = (data) => this.link?.handleRelayBinary(data);
        signal.onClose = (reason) => {
            // connected straight to the host, the game can go on without the server
            if (this.link?.mode === "direct" && reason === "lost") return;
            this.closed(this.error || reason);
        };
    }

    private makeLink() {
        const link = (this.link = new PeerLink(0, this.signal, false));
        link.onOpen = () => {
            this.status = "open";
            link.sendText({ type: "hello", name: this.name() });
            this.onChange();
        };
        link.onText = (msg) => {
            switch (msg.type) {
                case "lobby":
                    this.lobby = msg.state as LobbyState;
                    this.onChange();
                    break;
                case "start":
                    this.join(String(msg.joinToken));
                    break;
                case "game-close":
                    this.conn?.finish(String(msg.reason ?? ""));
                    this.conn = undefined;
                    break;
            }
        };
        link.onBinary = (data) => this.conn?.receive(data);
        link.onClose = () => this.closed(this.error || "lost");
    }

    private closed(reason: string) {
        if (this.status === "closed") return;
        this.status = "closed";
        this.error = reason;
        this.conn?.finish("host_closed");
        this.conn = undefined;
        this.link?.close();
        this.signal.close();
        this.onChange();
    }

    makeConnection(): Connection {
        const conn = new HostedConnection(
            (data) => this.link?.sendBinary(data),
            () => {
                this.link?.sendText({ type: "leave-game" });
                if (this.conn === conn) this.conn = undefined;
            },
        );
        this.conn = conn;
        return conn;
    }

    /** Lets the host know our name changed. */
    sayHello() {
        if (this.status === "open") this.link?.sendText({ type: "hello", name: this.name() });
    }

    leave() {
        this.error = "";
        this.closed("");
    }
}

let current: HostSession | GuestSession | undefined;

export function currentSession() {
    return current;
}

export function setSession(s: HostSession | GuestSession | undefined) {
    if (current && current !== s) current.leave();
    current = s;
}

/** The connection for a hosted:// game URL (see Game.tryJoinGame). */
export function hostedConnection(_url: string): Connection {
    if (!current) throw new Error("No hosted game to join");
    return current.makeConnection();
}
