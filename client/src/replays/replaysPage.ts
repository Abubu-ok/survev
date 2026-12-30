import { isGzip, isReplayFile, readReplayHead } from "../../../shared/net/matchReplay.ts";
import { api } from "../api.ts";
import type { AudioManager } from "../audioManager.ts";
import { type AccountReplayInfo, gameAccount } from "./gameAccount.ts";
import {
    closeMatchStats,
    downloadFile,
    fileStem,
    type MatchInfo,
    placings,
    showMatchStats,
    statsCsv,
    statsJson,
} from "./matchStats.ts";
import {
    deleteMatch,
    deleteReplay,
    exportBackup,
    importBackup,
    isBackupFile,
    listMatches,
    listReplays,
    loadReplay,
    loadReplayZipped,
    matchInfoOf,
    type MatchRecord,
    onReplaysChanged,
    pendingMatches,
    type SavedReplay,
    saveMatches,
    saveReplay,
    setPinned,
    syncPlayed,
} from "./replayStorage.ts";
import { modeName, openReplay } from "./replayTheater.ts";

/**
 * The menu's Replays page: an account (a name and password) at the top, then the replays kept in this browser, the
 * stats of every match (the history), the matches played while logged in, and the newest the server has. Any replay
 * plays full screen; any match's stats show as a table, and download as a spreadsheet (CSV) or JSON.
 */

const CSS = `
#rp{position:fixed;inset:0;z-index:1500;background:rgba(0,0,0,.7);display:flex;align-items:center;
justify-content:center;font-family:Arial,sans-serif;color:#eee}
#rp-box{width:min(940px,96vw);max-height:92vh;display:flex;flex-direction:column;background:#15181d;
border:1px solid #2c323b;border-radius:8px;overflow:hidden}
#rp-head{display:flex;align-items:center;padding:12px 16px;border-bottom:1px solid #262b33}
#rp-head h2{margin:0;flex:1;font-size:20px}
#rp-acc{padding:10px 16px;border-bottom:1px solid #262b33;font-size:14px}
#rp-acc input{background:#0f1114;border:1px solid #2c323b;color:#eee;padding:6px 8px;border-radius:4px;width:150px;
margin-right:6px}
#rp-acc .note{font-size:12px;opacity:.6;margin-top:6px}
#rp-acc .err{color:#ff7b6b;font-size:13px;margin-top:6px}
#rp-tabs{display:flex;gap:4px;padding:8px 16px 0}
.rp-tab{padding:6px 12px;border-radius:6px 6px 0 0;background:#1d2128;cursor:pointer;font-size:14px}
.rp-tab.on{background:#262b33;color:#ffd400}
#rp-tools{display:flex;gap:6px;align-items:center;padding:8px 16px;background:#262b33;font-size:13px}
#rp-tools{flex-wrap:wrap}
#rp-tools .grow{flex:1;opacity:.75;min-width:200px}
.rp-b.off{opacity:.45;cursor:default}
#rp-list{overflow-y:auto;padding:8px 16px 14px;min-height:160px}
.rp-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:6px;background:#1b1f25;margin-bottom:6px}
.rp-row .info{flex:1;min-width:0}
.rp-row .t{font-weight:bold;font-size:14px}
.rp-row .s{font-size:12px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-b{padding:5px 10px;background:#2c323b;border-radius:4px;cursor:pointer;font-size:13px;white-space:nowrap}
.rp-b:hover{background:#3a4150}
.rp-b.go{background:#3d8f3d}.rp-b.go:hover{background:#4aa64a}
.rp-b.on{background:#ffd400;color:#111}
.rp-empty{opacity:.6;font-size:14px;padding:18px 4px;text-align:center}
#rp-mode{display:flex;margin:0 0 8px;border-radius:6px;overflow:hidden;border:1px solid rgba(255,255,255,.25)}
#rp-mode span{flex:1;text-align:center;padding:6px 0;cursor:pointer;font-weight:bold;font-size:14px;
background:rgba(0,0,0,.25);color:#ddd}
#rp-mode span.on{background:#ffd400;color:#111}
#btn-replays-row{display:flex;gap:6px;margin-top:6px}
#btn-replays-row a{flex:1}
`;

const WATCH_KEY = "survev-watch-mode";

/** the menu's Play / Spectate switch: watching matches instead of playing them */
export function watchMode() {
    try {
        return localStorage.getItem(WATCH_KEY) === "1";
    } catch {
        return false;
    }
}

function setWatchMode(on: boolean) {
    try {
        localStorage.setItem(WATCH_KEY, on ? "1" : "0");
    } catch {
        // (not kept)
    }
}

function esc(s: string) {
    return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function clock(s: number) {
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function when(ms: number) {
    const d = new Date(ms);
    const today = new Date().toDateString() === d.toDateString();
    return today
        ? `Today ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
        : d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function kb(n: number) {
    return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

type Tab = "saved" | "history" | "account" | "recent";

/** a server's match as the stats pop-up takes it */
function serverInfo(r: AccountReplayInfo): MatchInfo {
    return {
        gameId: r.gameId,
        mapName: r.mapName,
        teamMode: r.teamMode,
        startedAt: r.createdAt,
        duration: r.duration,
        winningTeamId: r.winningTeamId ?? 0,
        board: r.players,
        youId: r.playerId,
    };
}

export class ReplaysPage {
    root?: HTMLDivElement;
    tab: Tab = "saved";
    error = "";
    busy = "";
    serverList: AccountReplayInfo[] = [];
    serverListFor: Tab | "" = "";

    constructor(readonly audioManager?: AudioManager) {
        if (!document.getElementById("rp-css")) {
            const style = document.createElement("style");
            style.id = "rp-css";
            style.textContent = CSS;
            document.head.appendChild(style);
        }
        onReplaysChanged(() => {
            if (this.root) void this.render();
        });
        gameAccount.onChange(() => {
            this.serverListFor = "";
            if (this.root) void this.render();
        });
    }

    /** the Play / Spectate switch and the Replays button, on the start menu */
    addMenuButtons(onChange: () => void) {
        const play = document.getElementById("btn-start-mode-0");
        if (play && !document.getElementById("rp-mode")) {
            const sw = document.createElement("div");
            sw.id = "rp-mode";
            sw.title = "Spectate: the play buttons (and the Offline box) let you watch a match that's going on, "
                + "with a free camera, instead of playing";
            sw.innerHTML = `<span data-watch="0">▶ Play</span><span data-watch="1">👁 Spectate</span>`;
            const paint = () => {
                for (const s of sw.querySelectorAll<HTMLElement>("span")) {
                    s.classList.toggle("on", (s.dataset.watch === "1") === watchMode());
                }
            };
            sw.addEventListener("click", (e) => {
                const s = (e.target as HTMLElement).closest<HTMLElement>("[data-watch]");
                if (!s) return;
                setWatchMode(s.dataset.watch === "1");
                paint();
                onChange();
            });
            paint();
            play.parentElement!.insertBefore(sw, play);
        }
        const host = document.getElementById("host-game-row");
        if (host && !document.getElementById("btn-replays-row")) {
            const row = document.createElement("div");
            row.id = "btn-replays-row";
            row.innerHTML = `<a class="btn-darken menu-option btn-host-option" id="btn-replays"
                title="Watch your matches again (every one is saved), with a free camera">🎬 Replays</a>
                <a class="btn-darken menu-option btn-host-option" id="btn-account"></a>`;
            host.insertAdjacentElement("afterend", row);
            row.querySelector<HTMLElement>("#btn-replays")!.onclick = () => this.open("saved");
            const acc = row.querySelector<HTMLElement>("#btn-account")!;
            acc.onclick = () => this.open(gameAccount.loggedIn ? "account" : "saved");
            const paintAcc = () => {
                acc.textContent = gameAccount.loggedIn ? `👤 ${gameAccount.username}` : "👤 Sign up / Log in";
                acc.title = gameAccount.loggedIn
                    ? "Your account: the replays of matches you play are kept with it"
                    : "Make an account (a name and a password) to keep your replays with it";
            };
            paintAcc();
            gameAccount.onChange(paintAcc);
        }
    }

    open(tab: Tab = this.tab) {
        this.tab = tab;
        this.error = "";
        if (!this.root) {
            this.root = document.createElement("div");
            this.root.id = "rp";
            this.root.addEventListener("click", (e) => this.onClick(e));
            this.root.addEventListener("keydown", (e) => {
                if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") void this.logIn(false);
                e.stopPropagation();
            });
            document.body.appendChild(this.root);
        }
        void this.render();
        void gameAccount.check();
        // (online matches that have ended since: their replays come in)
        void syncPlayed().then((n) => {
            if (n && this.root) void this.render();
        });
    }

    close() {
        this.root?.remove();
        this.root = undefined;
    }

    async render() {
        const root = this.root;
        if (!root) return;
        const saved = await listReplays().catch(() => [] as SavedReplay[]);
        const history = this.tab === "history" ? await listMatches().catch(() => [] as MatchRecord[]) : [];
        if ((this.tab === "account" || this.tab === "recent") && this.serverListFor !== this.tab) {
            await this.loadServerList();
        }
        const pending = pendingMatches().length;
        const tabs: Array<[Tab, string]> = [
            ["saved", `Saved here (${saved.length})`],
            ["history", "📊 Match history"],
            ["account", "My account"],
            ["recent", "Recent matches"],
        ];
        let list = "";
        let tools = "";
        if (this.tab === "saved") {
            tools = `<span class="grow">${
                pending
                    ? `${pending} online match${pending > 1 ? "es" : ""} waiting: replays come in once a match is over`
                    : "Every match you play is saved here (the newest 60, plus any you pin)"
            }</span><span class="rp-b" data-act="sync">↻ Check now</span>
            <label class="rp-b" title="A replay (.svreplay) or a backup (.svbackup)">⬆ Open file<input type="file"
                id="rp-file" accept=".svreplay,.svbackup,.gz,application/octet-stream" hidden></label>
            <span class="rp-b" data-act="backup" title="Every replay here and the match history, in one file">
                ⬇ Back up all</span>`;
            list = saved.length
                ? saved.map((r) => this.savedRow(r)).join("")
                : `<div class="rp-empty">No replays yet: play a match (online or against bots) and it'll be here.</div>`;
        } else if (this.tab === "history") {
            tools = `<span class="grow">Everyone's stats from every match you played or watched here, kept even once the
                replay is gone (${history.length})</span>
            <span class="rp-b" data-act="all-csv" title="Every match, one line per player: for a spreadsheet">
                ⬇ All (CSV)</span>
            <span class="rp-b" data-act="all-json">⬇ All (JSON)</span>`;
            const have = new Set(saved.map((s) => s.gameId));
            list = history.length
                ? history.map((m) => this.historyRow(m, have.has(m.gameId))).join("")
                : `<div class="rp-empty">No matches yet: play one and its stats will be here.</div>`;
        } else {
            tools = `<span class="grow">${
                this.tab === "account"
                    ? "Matches you played while logged in: stats for all, replays for the newest"
                    : "The newest matches the server has, anyone's: watch any of them"
            }</span><span class="rp-b" data-act="reload">↻ Refresh</span>
            <span class="rp-b" data-act="server-csv" title="These matches' stats, one line per player">⬇ CSV</span>`;
            const have = new Set(saved.map((s) => s.gameId));
            list = this.tab === "account" && !gameAccount.loggedIn
                ? `<div class="rp-empty">Log in above to see the matches you played on any device.</div>`
                : this.serverList.length
                ? this.serverList.map((r) => this.serverRow(r, have.has(r.gameId))).join("")
                : `<div class="rp-empty">${this.error ? esc(this.error) : "Nothing here yet."}</div>`;
        }
        root.innerHTML = `<div id="rp-box">
            <div id="rp-head"><h2>🎬 Replays</h2><span class="rp-b" data-act="close">✕</span></div>
            <div id="rp-acc">${this.accountHtml()}</div>
            <div id="rp-tabs">${
            tabs.map(([t, label]) =>
                `<span class="rp-tab${t === this.tab ? " on" : ""}" data-tab="${t}">${label}</span>`
            )
                .join("")
        }</div>
            <div id="rp-tools">${tools}</div>
            <div id="rp-list">${this.busy ? `<div class="rp-empty">${esc(this.busy)}</div>` : list}</div>
        </div>`;
        const file = root.querySelector<HTMLInputElement>("#rp-file");
        if (file) file.onchange = () => void this.importFile(file.files?.[0]);
    }

    accountHtml() {
        if (gameAccount.loggedIn) {
            return `Logged in as <b>${esc(gameAccount.username)}</b> · the matches you play are kept with your account
                <span class="rp-b" data-act="logout" style="margin-left:8px">Log out</span>`;
        }
        return `<input id="rp-user" placeholder="Name" maxlength="16" autocomplete="username">
            <input id="rp-pass" type="password" placeholder="Password" autocomplete="current-password">
            <span class="rp-b go" data-act="login">Log in</span>
            <span class="rp-b" data-act="register">Sign up</span>
            <div class="note">An account keeps the replays of your matches on the server, to watch on any device.
            Without one they're still saved in this browser.</div>
            ${this.error && this.tab === "saved" ? `<div class="err">${esc(this.error)}</div>` : ""}`;
    }

    savedRow(r: SavedReplay) {
        const you = r.you
            ? `${r.you.won ? "🏆 Won" : r.you.died ? "Died" : "Alive at the end"} · ${r.you.kills} kill${
                r.you.kills === 1 ? "" : "s"
            }`
            : r.playerId
            ? ""
            : "Watched";
        const bits = [
            when(r.meta.startedAt),
            `${clock(r.meta.duration)} long`,
            `${r.players} players`,
            r.offline ? "vs bots" : "online",
            kb(r.size),
        ];
        return `<div class="rp-row"><div class="info">
            <div class="t">${esc(modeName(r.meta.teamMode, r.meta.mapName))}${you ? ` · ${you}` : ""}</div>
            <div class="s">${bits.join(" · ")}</div></div>
            <span class="rp-b go" data-act="watch" data-id="${esc(r.gameId)}">▶ Watch</span>
            <span class="rp-b" data-act="stats" data-id="${esc(r.gameId)}" title="Everyone's stats">📊</span>
            <span class="rp-b" data-act="download" data-id="${esc(r.gameId)}" title="Save the replay file">⬇</span>
            <span class="rp-b${r.pinned ? " on" : ""}" data-act="pin" data-id="${esc(r.gameId)}"
                title="Pinned replays are kept however many new ones come">📌</span>
            <span class="rp-b" data-act="delete" data-id="${esc(r.gameId)}" title="Delete">🗑</span></div>`;
    }

    historyRow(m: MatchRecord, hasReplay: boolean) {
        const info = matchInfoOf(m);
        const me = m.playerId ? placings(info).find((p) => p.id === m.playerId) : undefined;
        const won = me && info.winningTeamId && me.teamId === info.winningTeamId;
        const you = me
            ? `${won ? "🏆 Won" : `#${me.place}`} · ${me.kills} kill${me.kills === 1 ? "" : "s"} · ${
                Math.round(me.damage)
            } damage`
            : "Watched";
        const top = [...m.board].sort((a, b) => b.kills - a.kills)[0];
        const bits = [
            when(m.meta.startedAt),
            `${clock(m.meta.duration)} long`,
            `${m.board.length} players`,
            m.offline ? "vs bots" : "online",
            top?.kills ? `most kills: ${top.name} (${top.kills})` : "",
            hasReplay ? "" : "replay deleted",
        ].filter(Boolean);
        const id = esc(m.gameId);
        return `<div class="rp-row"><div class="info">
            <div class="t">${esc(modeName(m.meta.teamMode, m.meta.mapName))} · ${esc(you)}</div>
            <div class="s">${esc(bits.join(" · "))}</div></div>
            <span class="rp-b go" data-act="stats" data-id="${id}">📊 Stats</span>
            <span class="rp-b${hasReplay ? "" : " off"}" data-act="${hasReplay ? "watch" : ""}" data-id="${id}"
                title="${hasReplay ? "Watch the replay" : "The replay isn't kept here any more"}">▶</span>
            <span class="rp-b" data-act="forget" data-id="${id}" title="Forget this match (and its replay)">🗑</span>
            </div>`;
    }

    serverRow(r: AccountReplayInfo, saved: boolean) {
        const you = r.kills !== undefined ? ` · #${r.rank} · ${r.kills} kill${r.kills === 1 ? "" : "s"}` : "";
        const who = r.players.slice(0, 6).map((p) => p.name).join(", ") + (r.players.length > 6 ? "..." : "");
        const kept = saved || r.size > 0;
        const bits = [
            when(r.createdAt),
            `${clock(r.duration)} long`,
            `${r.players.length} players`,
            kept ? (r.size ? kb(r.size) : "") : "replay no longer kept",
            who,
        ].filter(Boolean);
        const id = esc(r.gameId);
        return `<div class="rp-row"><div class="info">
            <div class="t">${esc(modeName(r.teamMode, r.mapName))}${you}</div>
            <div class="s">${esc(bits.join(" · "))}</div></div>
            <span class="rp-b" data-act="server-stats" data-id="${id}" title="Everyone's stats">📊</span>
            ${
            kept
                ? `<span class="rp-b go" data-act="fetch" data-id="${id}">${saved ? "▶ Watch" : "▶ Get & watch"}</span>
            <span class="rp-b" data-act="server-download" data-id="${id}" title="Save the replay file">⬇</span>`
                : ""
        }</div>`;
    }

    async loadServerList() {
        this.serverListFor = this.tab;
        this.serverList = [];
        this.error = "";
        if (this.tab === "account" && !gameAccount.loggedIn) return;
        try {
            this.serverList = this.tab === "account" ? await gameAccount.replays() : await gameAccount.recent();
            if (this.tab === "account") {
                // (the account's matches go in the history here too, stats and all)
                void saveMatches(
                    this.serverList.map((r) => {
                        const i = serverInfo(r);
                        return {
                            gameId: i.gameId,
                            meta: {
                                gameId: i.gameId,
                                mapName: i.mapName,
                                teamMode: i.teamMode,
                                startedAt: i.startedAt,
                                duration: i.duration,
                                winningTeamId: i.winningTeamId,
                                starId: 0,
                            },
                            board: i.board,
                            playerId: r.playerId ?? 0,
                            offline: false,
                            savedAt: Date.now(),
                        };
                    }),
                ).catch(() => {});
            }
        } catch (err) {
            this.error = (err as Error).message;
        }
    }

    async onClick(e: MouseEvent) {
        const el = e.target as HTMLElement;
        if (el.id === "rp") {
            this.close();
            return;
        }
        const tab = el.closest<HTMLElement>("[data-tab]")?.dataset.tab as Tab | undefined;
        if (tab) {
            this.tab = tab;
            this.error = "";
            this.serverListFor = "";
            void this.render();
            return;
        }
        const btn = el.closest<HTMLElement>("[data-act]");
        if (!btn) return;
        const id = btn.dataset.id ?? "";
        switch (btn.dataset.act) {
            case "close":
                this.close();
                break;
            case "login":
                await this.logIn(false);
                break;
            case "register":
                await this.logIn(true);
                break;
            case "logout":
                await gameAccount.logout().catch(() => {});
                break;
            case "sync":
                this.busy = "Checking for new replays...";
                await this.render();
                await syncPlayed().catch(() => 0);
                this.busy = "";
                await this.render();
                break;
            case "reload":
                this.serverListFor = "";
                await this.render();
                break;
            case "watch":
                await this.watch(id);
                break;
            case "fetch":
                await this.fetchAndWatch(id);
                break;
            case "download":
                await this.download(id);
                break;
            case "stats":
                await this.showStats(id);
                break;
            case "forget":
                if (confirm("Forget this match? Its stats (and its replay, if it's here) are deleted.")) {
                    await deleteMatch(id);
                }
                break;
            case "server-stats": {
                const r = this.serverList.find((x) => x.gameId === id);
                if (r) {
                    showMatchStats(serverInfo(r), [{ label: "▶ Watch", run: () => void this.fetchAndWatch(id) }]);
                }
                break;
            }
            case "server-download":
                if (await this.fetchReplay(id)) await this.download(id);
                break;
            case "server-csv": {
                const list = this.serverList.map(serverInfo);
                if (list.length) downloadFile(`survev-${this.tab}-matches.csv`, statsCsv(list), "text/csv");
                break;
            }
            case "all-csv":
            case "all-json": {
                const list = (await listMatches()).map(matchInfoOf);
                if (!list.length) break;
                if (btn.dataset.act === "all-csv") downloadFile("survev-match-history.csv", statsCsv(list), "text/csv");
                else downloadFile("survev-match-history.json", statsJson(list), "application/json");
                break;
            }
            case "backup": {
                this.busy = "Packing everything up...";
                await this.render();
                try {
                    const data = await exportBackup();
                    const date = new Date().toISOString().slice(0, 10);
                    downloadFile(`survev-backup-${date}.svbackup`, data as Uint8Array<ArrayBuffer>);
                } catch (err) {
                    alert(`The backup couldn't be made: ${(err as Error).message}`);
                }
                this.busy = "";
                await this.render();
                break;
            }
            case "pin": {
                const r = (await listReplays()).find((x) => x.gameId === id);
                if (r) await setPinned(id, !r.pinned);
                break;
            }
            case "delete":
                if (confirm("Delete this replay from this browser?")) await deleteReplay(id);
                break;
        }
    }

    async logIn(register: boolean) {
        const user = this.root?.querySelector<HTMLInputElement>("#rp-user")?.value ?? "";
        const pass = this.root?.querySelector<HTMLInputElement>("#rp-pass")?.value ?? "";
        this.error = "";
        try {
            if (register) await gameAccount.register(user, pass);
            else await gameAccount.login(user, pass);
        } catch (err) {
            this.error = (err as Error).message;
            this.tab = "saved";
            await this.render();
            const u = this.root?.querySelector<HTMLInputElement>("#rp-user");
            if (u) u.value = user;
        }
    }

    async watch(gameId: string) {
        closeMatchStats();
        const r = (await listReplays()).find((x) => x.gameId === gameId);
        const bytes = await loadReplay(gameId);
        if (!bytes) return;
        this.openTheater(bytes, r?.playerId, r ? modeName(r.meta.teamMode, r.meta.mapName) : undefined);
    }

    openTheater(bytes: Uint8Array, youId?: number, title?: string) {
        this.root?.style.setProperty("display", "none");
        try {
            openReplay(bytes, {
                youId,
                title,
                audioManager: this.audioManager,
                onClose: () => this.root?.style.setProperty("display", ""),
            });
        } catch (err) {
            this.root?.style.setProperty("display", "");
            alert(`This replay couldn't be opened: ${(err as Error).message}`);
        }
    }

    /** a server's replay, kept here (if it isn't already). False if it couldn't be had. */
    async fetchReplay(gameId: string) {
        if ((await listReplays()).some((x) => x.gameId === gameId)) return true;
        this.busy = "Getting the replay...";
        await this.render();
        try {
            const res = await fetch(api.resolveUrl(`/api/replay/${encodeURIComponent(gameId)}`));
            if (!res.ok) throw new Error(res.status === 404 ? "The server doesn't have it any more" : `${res.status}`);
            const playerId = this.serverList.find((r) => r.gameId === gameId)?.playerId ?? 0;
            await saveReplay(new Uint8Array(await res.arrayBuffer()), { playerId, offline: false });
            this.busy = "";
            await this.render();
            return true;
        } catch (err) {
            this.busy = "";
            this.error = `Couldn't get it: ${(err as Error).message}`;
            await this.render();
            return false;
        }
    }

    async fetchAndWatch(gameId: string) {
        if (await this.fetchReplay(gameId)) await this.watch(gameId);
    }

    /** the stats pop-up for a match kept here (from the history, or read from its replay) */
    async showStats(gameId: string) {
        let rec = (await listMatches()).find((m) => m.gameId === gameId);
        const saved = (await listReplays()).find((r) => r.gameId === gameId);
        if (!rec && saved) {
            const bytes = await loadReplay(gameId);
            if (bytes) {
                rec = {
                    gameId,
                    meta: saved.meta,
                    board: readReplayHead(bytes).board,
                    playerId: saved.playerId,
                    offline: saved.offline,
                    savedAt: saved.savedAt,
                };
            }
        }
        if (!rec) return;
        const extra = saved
            ? [
                { label: "▶ Watch", run: () => void this.watch(gameId) },
                { label: "⬇ Replay", title: "Save the replay file", run: () => void this.download(gameId) },
            ]
            : [];
        showMatchStats(matchInfoOf(rec), extra);
    }

    async download(gameId: string) {
        const data = await loadReplayZipped(gameId);
        if (!data) return;
        const r = (await listReplays()).find((x) => x.gameId === gameId);
        const stem = r ? fileStem(r.meta) : `survev-${gameId.slice(0, 8)}`;
        downloadFile(`${stem}.svreplay`, data as Uint8Array<ArrayBuffer>);
    }

    async importFile(file?: File) {
        if (!file) return;
        const bytes = new Uint8Array(await file.arrayBuffer());
        try {
            if (isBackupFile(bytes)) {
                const got = await importBackup(bytes);
                alert(`Backup opened: ${got.replays} replays and ${got.matches} matches' stats.`);
                return;
            }
            if (!isGzip(bytes) && !isReplayFile(bytes)) throw new Error("not a replay file");
            const saved = await saveReplay(bytes, { playerId: 0, offline: false, pinned: true });
            await this.watch(saved.gameId);
        } catch (err) {
            alert(`That file couldn't be opened: ${(err as Error).message}`);
        }
    }
}
