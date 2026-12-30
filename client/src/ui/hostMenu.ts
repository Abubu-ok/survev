// The "Host Game" / "Join with Code" window on the home page (see host/hostSession.ts for how it works).

import $ from "jquery";
import type { MatchLoadouts } from "../../../shared/utils/matchLoadout.ts";
import type { ConfigManager } from "../config.ts";
import {
    currentSession,
    GuestSession,
    HostSession,
    type LobbyPlayer,
    type LobbyState,
    setSession,
    teamChoices,
} from "../host/hostSession.ts";
import {
    BALANCED_BOT_LEVEL,
    fillBotModeSelect,
    resolveBotMode,
    TEAM_SIZES,
    teamSizePickable,
} from "../offline/offlineModes.ts";
import type { CustomBot } from "../offline/workerConnection.ts";
import { MenuModal } from "./menuModal.ts";

const ERRORS: Record<string, string> = {
    not_found: "No game with that code. Check it and try again.",
    full: "That game is full.",
    rate_limited: "Too many connections from your network. Try again in a little while.",
    kicked: "The host removed you from the game.",
    host_left: "The host closed the game.",
    lost: "Lost the connection.",
    unreachable:
        "Couldn't reach the server. If nobody has played for a while it takes up to a minute to start: try again shortly.",
};

const LINK_TITLES: Record<string, string> = {
    host: "Host (the match runs on their computer)",
    direct: "Connected straight to the host",
    relay: "Connected through the server (a little more lag)",
    connecting: "Connecting...",
    closed: "Disconnected",
};

/** how many items a set of Loadouts hands out (the people's and the bots') */
function loadoutItemCount(l: MatchLoadouts | undefined) {
    if (!l) return 0;
    return [...Object.values(l.player), ...Object.values(l.bots)].filter(Boolean).length;
}

function levelLabel(level: number) {
    return level >= BALANCED_BOT_LEVEL ? "Mixed levels" : `Level ${level}`;
}

export class HostMenu {
    modal = new MenuModal($("#modal-host-game"));
    /** the join form is showing (no lobby yet) */
    joining = false;

    constructor(
        private config: ConfigManager,
        /** stashes the home page's name box into the config first, so it's up to date */
        private refreshName: () => void,
        /** into the match, with the join token the host handed out */
        private joinGame: (joinToken: string) => void,
        /** the Custom Bots list from the home page */
        private customBots: () => CustomBot[] = () => [],
        /** the Loadouts set on the home page (undefined: none) */
        private matchLoadouts: () => MatchLoadouts | undefined = () => undefined,
    ) {
        this.modal.skipFade = true;
        this.initControls();

        $("#btn-host-game").on("click", () => {
            this.refreshName();
            if (!currentSession() || currentSession()?.status === "closed") this.host();
            this.show();
        });
        $("#btn-join-hosted").on("click", () => {
            this.refreshName();
            const s = currentSession();
            this.joining = !s || s.status === "closed";
            this.show();
            if (this.joining) setTimeout(() => $("#host-join-code").trigger("focus"), 0);
        });

        // an invite link: ?join=CODE
        const params = new URLSearchParams(window.location.search);
        const code = params.get("join");
        if (code) {
            params.delete("join");
            window.history.replaceState(
                "",
                "",
                params.size ? `${window.location.pathname}?${params.toString()}` : window.location.pathname,
            );
            $("#host-join-code").val(code.toUpperCase().slice(0, 5));
            this.joining = true;
            setTimeout(() => {
                this.refreshName();
                this.join(code);
                this.show();
            }, 0);
        }
        this.updateHomeButtons();
    }

    private name() {
        return (this.config.get("playerName") || "").trim() || "Player";
    }

    private host() {
        const s = new HostSession(
            () => this.name(),
            this.config.get("hostSettings") ?? {},
            (token) => {
                this.modal.hide();
                this.joinGame(token);
            },
            this.customBots,
            this.matchLoadouts,
        );
        s.onChange = () => this.onSessionChange();
        setSession(s);
        this.joining = false;
    }

    private join(code: string) {
        code = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
        if (code.length < 5) {
            $("#host-status").addClass("error").text("Codes are 5 letters and numbers.").show();
            return;
        }
        const s = new GuestSession(code, () => this.name(), (token) => {
            this.modal.hide();
            this.joinGame(token);
        });
        s.onChange = () => this.onSessionChange();
        setSession(s);
        this.joining = false;
        this.render();
    }

    private onSessionChange() {
        const s = currentSession();
        // (no need to keep the host's settings in step with every change, but it's cheap)
        if (s instanceof HostSession) this.config.set("hostSettings", { ...s.settings });
        this.updateHomeButtons();
        if (this.modal.isVisible()) this.render();
    }

    show() {
        this.render();
        this.modal.show(true);
    }

    /** Back on the home page after a match: back to the lobby, if we're still in one. */
    onGameComplete() {
        const s = currentSession();
        if (s && (s.status !== "closed" || s.error)) this.show();
    }

    private leave() {
        const s = currentSession();
        if (s instanceof HostSession && s.guests.size > 0) {
            if (!window.confirm("Close your game? Everyone in it is sent back to the home page.")) return;
        }
        setSession(undefined);
        this.updateHomeButtons();
        this.modal.hide();
    }

    private updateHomeButtons() {
        const s = currentSession();
        const inLobby = !!s && s.status !== "closed";
        const code = s instanceof HostSession ? s.code : s?.code;
        $("#btn-host-game").text(inLobby ? `Lobby ${code || ""}`.trim() : "Host Game");
        $("#btn-join-hosted").text(inLobby ? "Leave Lobby" : "Join with Code");
        $("#btn-join-hosted").toggleClass("in-lobby", inLobby);
    }

    private initControls() {
        const modeSelect = $<HTMLSelectElement>("#host-mode");
        fillBotModeSelect(modeSelect[0]);
        const sizeSelect = $<HTMLSelectElement>("#host-team-size");
        for (const s of TEAM_SIZES) sizeSelect.append($("<option>").val(`${s.teamMode}`).text(s.label));
        const level = $<HTMLSelectElement>("#host-bot-level");
        level.append($("<option>").val(`${BALANCED_BOT_LEVEL}`).text("Mixed"));
        for (let i = 1; i <= 10; i++) level.append($("<option>").val(`${i}`).text(`Level ${i}`));

        const host = () => {
            const s = currentSession();
            return s instanceof HostSession ? s : undefined;
        };
        modeSelect.on("change", () => host()?.setSettings({ modeIdx: Number(modeSelect.val()) }));
        sizeSelect.on("change", () => host()?.setSettings({ teamMode: Number(sizeSelect.val()) }));
        level.on("change", () => host()?.setSettings({ botLevel: Number(level.val()) }));
        $("#host-bots").on("change", () => host()?.setSettings({ bots: Number($("#host-bots").val()) }));
        $("#host-fill").on("change", () => host()?.setSettings({ fillSquads: $("#host-fill").prop("checked") }));
        $("#host-custom").on("change", () => host()?.setSettings({ customBots: $("#host-custom").prop("checked") }));
        $("#host-prob").on("change", () => host()?.setSettings({ probability: $("#host-prob").prop("checked") }));
        $("#host-geared").on("change", () => host()?.setSettings({ gearedStart: $("#host-geared").prop("checked") }));
        $("#host-loadouts").on("change", () => host()?.setSettings({ loadouts: $("#host-loadouts").prop("checked") }));
        $("#host-spawn-all").on(
            "change",
            () => host()?.setSettings({ spawnAll: $("#host-spawn-all").prop("checked") }),
        );
        // typing mustn't set off menu hotkeys
        $("#modal-host-game input").on("keydown", (e) => e.stopPropagation());
        $("#host-join-code").on("keydown", (e) => {
            if (e.key === "Enter") this.join(String($("#host-join-code").val()));
        });
        $("#btn-host-join-go").on("click", () => this.join(String($("#host-join-code").val())));
        $("#btn-host-random").on("click", () => host()?.randomTeams());
        $("#btn-host-start").on("click", () => host()?.startMatch());
        $("#btn-host-end").on("click", () => {
            if (window.confirm("End the match for everyone?")) host()?.endMatch();
        });
        $("#btn-host-leave").on("click", () => this.leave());
        $("#btn-host-copy").on("click", () => {
            const s = host();
            if (!s?.code) return;
            const link = `${window.location.origin}${window.location.pathname}?join=${s.code}`;
            const done = () => {
                $("#btn-host-copy").text("Copied!");
                setTimeout(() => $("#btn-host-copy").text("Copy invite link"), 1500);
            };
            navigator.clipboard?.writeText(link).then(done, () => window.prompt("Invite link:", link));
        });
        // "Leave Lobby" on the home page
        $("#btn-join-hosted").on("click", (e) => {
            if (!$("#btn-join-hosted").hasClass("in-lobby")) return;
            e.stopImmediatePropagation();
            this.leave();
        });
    }

    render() {
        const s = currentSession();
        const status = $("#host-status");
        const isHost = s instanceof HostSession;
        const joinForm = this.joining || (s instanceof GuestSession && s.status === "closed");
        $("#host-title").text(isHost ? "Host Game" : "Join with Code");
        $("#host-join-form").toggle(joinForm && !isHost);

        // what's happening (or what went wrong)
        let text = "";
        let error = false;
        if (s && s.status === "closed" && (s.error || isHost)) {
            text = ERRORS[s.error] ?? (s.error ? `Disconnected (${s.error}).` : "The lobby is closed.");
            error = true;
        } else if (!this.joining && s?.status === "connecting") {
            text = "Connecting to the server...";
        } else if (s instanceof GuestSession && s.status === "linking") {
            text = "Connecting to the host...";
        }
        status.toggleClass("error", error).text(text);

        const host = isHost ? (s as HostSession) : undefined;
        const lobby: LobbyState | undefined = host
            ? host.state()
            : s instanceof GuestSession && s.status === "open"
            ? s.lobby
            : undefined;
        const live = !!lobby && s?.status !== "closed";

        $("#host-code-row").toggle(!!host?.code && live);
        $("#host-code").text(host?.code ?? "");
        $("#host-settings").toggle(!!host && live);
        $("#host-lobby").toggle(live);
        $("#host-summary").toggle(!host && live);

        if (!lobby || !live) {
            $("#host-players").empty();
            $("#btn-host-start, #btn-host-end").hide();
            $("#host-wait").text("");
            $("#host-note").text("");
            $("#btn-host-leave").toggle(!!s && s.status !== "closed");
            return;
        }
        const set = lobby.settings;
        const mode = resolveBotMode(set.modeIdx, set.teamMode);
        const choices = teamChoices(set);
        if (host) {
            const keep = (sel: string, v: string) => {
                const el = $(sel);
                if (!el.is(":focus")) el.val(v);
            };
            keep("#host-mode", `${set.modeIdx}`);
            keep("#host-team-size", `${set.teamMode}`);
            $("#host-team-size-row").toggle(teamSizePickable(set.modeIdx));
            keep("#host-bots", `${set.bots}`);
            keep("#host-bot-level", `${set.botLevel}`);
            $("#host-fill").prop("checked", set.fillSquads);
            $("#host-custom").prop("checked", set.customBots);
            $("#host-prob").prop("checked", set.probability);
            $("#host-geared").prop("checked", set.gearedStart);
            $("#host-spawn-all").prop("checked", set.spawnAll);
            const own = this.customBots().length;
            $("#host-custom-count").text(own ? `(${own})` : "(none yet)");
            $("#host-loadouts").prop("checked", set.loadouts);
            const items = loadoutItemCount(this.matchLoadouts());
            $("#host-loadouts-count").text(items ? `(${items} item${items > 1 ? "s" : ""})` : "(none set yet)");
            // (only squads in duo/squad matches have empty seats of their own to fill)
            $("#host-fill-row").toggle(choices.length > 0 && !choices.some((c) => c.label === "Red"));
            $("#host-settings select, #host-settings input").prop("disabled", lobby.running);
        } else {
            $("#host-summary").text(
                `${mode.label}  ·  ${
                    set.bots
                        ? `${set.bots} ${set.probability ? "probability " : ""}bots (${
                            levelLabel(set.botLevel).toLowerCase()
                        })`
                        : "no bots"
                }${set.gearedStart ? "  ·  geared start" : ""}${set.loadouts ? "  ·  loadouts" : ""}${
                    set.spawnAll && set.bots ? "  ·  all at once" : ""
                }`,
            );
        }

        $("#host-count").text(`(${lobby.players.length})`);
        $("#btn-host-random").toggle(!!host && choices.length > 0 && !lobby.running);
        const list = $("#host-players").empty();
        const myId = s instanceof GuestSession ? s.myId : 0;
        for (const p of lobby.players) list.append(this.playerRow(p, choices, host, p.id === myId, lobby.running));

        const playing = lobby.players.filter((p) => p.playing).length;
        if (host) {
            $("#btn-host-start").toggle(!lobby.running).toggleClass("disabled", host.status !== "open");
            $("#btn-host-end").toggle(lobby.running);
            const ready = lobby.players.filter((p) => p.link === "host" || p.link === "direct" || p.link === "relay");
            $("#host-wait").text(
                lobby.running
                    ? `Match on: ${playing} ${playing === 1 ? "person" : "people"} in it`
                    : `${ready.length} ${ready.length === 1 ? "person" : "people"} + ${set.bots} bots`,
            );
            $("#host-note").text(
                "The match runs on this computer: keep this tab open, and in front, until it's over (in the background the "
                    + "browser slows it down for everyone). Send friends the code or the invite link. A yellow dot means that "
                    + "player connects through the server (a little more lag).",
            );
        } else {
            $("#btn-host-start, #btn-host-end").hide();
            $("#host-wait").text(
                lobby.running ? "A match is on: you'll be in the next one" : "Waiting for the host to start...",
            );
            $("#host-note").text("");
        }
        $("#btn-host-leave").show();
    }

    private playerRow(
        p: LobbyPlayer,
        choices: Array<{ value: number; label: string }>,
        host: HostSession | undefined,
        me: boolean,
        running: boolean,
    ) {
        const row = $("<div>").addClass("host-player").toggleClass("me", me);
        row.append($("<span>").addClass(`host-dot ${p.link}`).attr("title", LINK_TITLES[p.link] ?? ""));
        const name = $("<span>").addClass("host-player-name").text(p.name);
        if (p.id === 0) name.append($("<span>").addClass("host-player-tag").text("host"));
        else if (me) name.append($("<span>").addClass("host-player-tag").text("you"));
        if (running && p.playing) name.append($("<span>").addClass("host-player-tag").text("playing"));
        row.append(name);
        if (choices.length) {
            if (host && !running) {
                const sel = $<HTMLSelectElement>("<select>");
                for (const c of choices) sel.append($("<option>").val(`${c.value}`).text(c.label));
                sel.val(`${p.team}`);
                sel.on("change", () => host.setTeam(p.id, Number(sel.val())));
                row.append(sel);
            } else {
                row.append(
                    $("<span>").addClass("host-team-label").text(
                        choices.find((c) => c.value === p.team)?.label ?? "Auto",
                    ),
                );
            }
        }
        if (host && p.id !== 0) {
            const kick = $("<a>").addClass("host-kick").attr("title", "Remove from the game").text("✕");
            kick.on("click", () => host.kick(p.id));
            row.append(kick);
        }
        return row;
    }
}
