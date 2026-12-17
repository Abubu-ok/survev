import { GameObjectDefs } from "../../../shared/defs/register.ts";
import { type Highlight, HighlightKind, type MatchSummaryMsg, type SummaryPlayer } from "../../../shared/net/net.ts";
import type { AudioManager } from "../audioManager.ts";
import type { Map } from "../map.ts";
import { ReplayView, VIEW_CLOSE } from "./replayView.ts";

/**
 * End-of-match stats board (team totals, awards, and every player's numbers) and replays of the match's best moment,
 * our own best moment and how we died, drawn like the game and played like a video (see ReplayView). A button on the
 * end screen opens it; it fills in further when the final results arrive.
 */

const FACTION_COLORS: Record<number, string> = { 1: "#d33b3b", 2: "#3b6fd3", 3: "#3bb34a", 4: "#e08a2c" };
const FACTION_NAMES: Record<number, string> = { 1: "Red", 2: "Blue", 3: "Green", 4: "Orange" };

const CLIP_LABELS: Record<HighlightKind, string> = {
    [HighlightKind.Match]: "🏆 Best of the match",
    [HighlightKind.Mine]: "⭐ Your best",
    [HighlightKind.Death]: "☠ How you died",
};

type SortKey = "kills" | "damage" | "damageTaken" | "timeAlive" | "longestKill";
type Filter = "all" | "team" | "squad" | number;

const STYLE = `
#ms-btn{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:1000;padding:7px 16px;border-radius:6px;
 background:#2e7d32;color:#fff;font:bold 15px Roboto Condensed,Arial,sans-serif;cursor:pointer;display:none;
 box-shadow:0 2px 6px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);user-select:none}
#ms-btn:hover{background:#388e3c}
#ms-overlay{position:fixed;inset:0;z-index:1001;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center}
#ms-panel{background:#1d2127;color:#eee;border-radius:10px;width:min(1040px,96vw);max-height:94vh;display:flex;flex-direction:column;
 font:14px Roboto Condensed,Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.6);overflow:hidden;outline:none}
#ms-head{display:flex;align-items:center;gap:6px;padding:10px 12px;background:#14171b}
#ms-head .ms-tab{padding:6px 12px;border-radius:5px;cursor:pointer;background:#2a2f36;font-weight:bold}
#ms-head .ms-tab.on{background:#2e7d32}
#ms-head .ms-note{margin-left:auto;opacity:.65;font-size:12px}
#ms-close{cursor:pointer;font-size:20px;padding:0 6px;opacity:.8}
#ms-body{overflow:auto;padding:8px 12px 12px}
#ms-teams,#ms-awards{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
#ms-teams>div{flex:1 1 150px;background:#262b32;border-radius:6px;padding:6px 10px;cursor:pointer;border:1px solid transparent;border-left:4px solid var(--c)}
#ms-teams>div:hover{background:#2d333b}
#ms-teams>div.on{border-color:var(--c)}
#ms-teams b{font-size:15px}#ms-teams .ms-won{float:right;font-size:12px;color:#ffd400;font-weight:bold}
#ms-teams .ms-sub,#ms-awards .ms-sub{font-size:12px;opacity:.75;margin-top:2px}
#ms-awards>div{flex:1 1 150px;background:#22262c;border-radius:6px;padding:5px 10px;min-width:0}
#ms-awards b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ms-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}
.ms-chip{cursor:pointer;background:#2a2f36;border-radius:5px;padding:4px 10px;font-weight:bold;user-select:none;white-space:nowrap}
.ms-chip:hover{background:#363c45}.ms-chip.on{background:#2e7d32}
#ms-you{margin-left:auto;cursor:pointer;font-size:13px;opacity:.9}#ms-you:hover{text-decoration:underline}
#ms-table{width:100%;border-collapse:collapse}
#ms-table th{position:sticky;top:0;background:#1d2127;text-align:left;font-size:12px;opacity:.7;padding:4px 6px;cursor:pointer}
#ms-table td{padding:4px 6px;border-top:1px solid #2a2f36;white-space:nowrap}
#ms-table td.ms-num{text-align:right}#ms-table th.ms-num{text-align:right}
#ms-table tr.ms-me td{background:#2b3a2c}
#ms-table tr.ms-dead td.ms-name{color:#9aa0a8}
.ms-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:middle}
#ms-clips{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
#ms-replay{display:flex;flex-direction:column;align-items:stretch;gap:6px}
#ms-replay:fullscreen{background:#111;padding:8px 14px;justify-content:center}
#ms-replay:fullscreen #ms-canvas{max-height:calc(100vh - 150px)}
#ms-canvas{width:100%;max-height:calc(94vh - 222px);object-fit:contain;aspect-ratio:16/9;border-radius:6px;background:#000;display:block}
#ms-ctrl{display:flex;gap:5px;align-items:center;flex-wrap:wrap}
#ms-ctrl .ms-b{cursor:pointer;background:#2a2f36;border-radius:5px;padding:4px 6px;font-size:13px;font-weight:bold;user-select:none;min-width:18px;text-align:center;white-space:nowrap}
#ms-ctrl .ms-b:hover{background:#363c45}
#ms-ctrl .ms-b.on{background:#2e7d32}
#ms-canvas.ms-pick{cursor:pointer}
#ms-who{width:128px;overflow:hidden;text-overflow:ellipsis}
#ms-cam{width:96px}#ms-zoom{width:66px}#ms-save{width:104px}
#ms-time{font:bold 13px monospace;opacity:.85;min-width:96px;text-align:center}
#ms-seek{position:relative;height:16px;cursor:pointer;margin:2px 0}
#ms-seek .ms-track{position:absolute;left:0;right:0;top:6px;height:4px;background:#3a4048;border-radius:2px}
#ms-seek .ms-fill{position:absolute;left:0;top:6px;height:4px;background:#ffd400;border-radius:2px}
#ms-seek .ms-knob{position:absolute;top:2px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.6)}
#ms-seek .ms-kill{position:absolute;top:3px;width:3px;height:10px;margin-left:-1px;background:#e53935;border-radius:1px}
#ms-title{font-weight:bold;font-size:16px;text-align:center}
#ms-keys{font-size:11px;opacity:.55;text-align:center}
`;

function teamColor(p: SummaryPlayer, faction: boolean): string {
    if (faction && FACTION_COLORS[p.teamId]) return FACTION_COLORS[p.teamId];
    // a steady colour per squad
    const hue = (p.groupId * 137.508) % 360;
    return `hsl(${hue.toFixed(0)},70%,58%)`;
}

function humanTime(s: number): string {
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function esc(s: string): string {
    return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function weaponName(type: string | undefined): string {
    const def = type ? GameObjectDefs.typeToDefSafe(type) as { name?: string } | undefined : undefined;
    return def?.name ?? "";
}

export class MatchSummaryUi {
    msg?: MatchSummaryMsg;
    localId = 0;
    map?: Map;
    tab: "board" | "replay" = "board";
    sortKey: SortKey = "kills";
    filter: Filter = "all";
    /** the replay picked by hand (until then: how we died, or the match's best) */
    picked?: HighlightKind;
    built = false;
    raf = 0;
    playTime = 0;
    lastTs = 0;
    paused = false;
    speed = 1;
    follow = true;
    wide = false;
    /** who the camera follows, when it isn't who the replay is about (player id) */
    watchId?: number;
    /** play the replay's sounds */
    sound = true;
    /** slow down for a moment around each of the star's kills */
    slowmo = true;
    view?: ReplayView;
    audioManager?: AudioManager;
    /** a clip being saved to a video file */
    saveStarting = false;
    /** the replay on screen was replaced by a better one while it was being saved */
    newReplayWaiting = false;
    saving?: { rec: MediaRecorder; cancelled: boolean; copy: HTMLCanvasElement; track?: CanvasCaptureMediaStreamTrack };

    receive(msg: MatchSummaryMsg, localId: number, map: Map, audioManager?: AudioManager) {
        // keep the final board if a late non-final one turns up
        if (this.msg?.final && !msg.final) return;
        const key = (h?: Highlight) => h ? `${h.kind}/${h.starId}/${h.kills}/${h.frames.length}` : "";
        const before = key(this.clip());
        this.msg = msg;
        const sameReplay = key(this.clip()) === before;
        this.localId = localId;
        this.map = map;
        this.audioManager = audioManager;
        this.build();
        // a clip being saved plays to its end first (see saveClip)
        if (this.saving) {
            if (sameReplay) this.renderHead();
            else this.newReplayWaiting = true;
            return;
        }
        if (!sameReplay) this.rewind();
        const btn = document.getElementById("ms-btn")!;
        btn.style.display = "block";
        btn.textContent = msg.clips.length ? "Match stats & replays" : "Match stats";
        if (!this.isOpen()) return;
        // watching a replay that's still the same one: leave it running
        if (this.tab === "replay" && sameReplay && this.view) this.renderHead();
        else this.render();
    }

    /** the replay to show */
    clip(): Highlight | undefined {
        const clips = this.msg?.clips ?? [];
        return clips.find((c) => c.kind === this.picked) ?? clips.find((c) => c.kind === HighlightKind.Death)
            ?? clips[0];
    }

    /** back to the start of the (new) replay */
    rewind() {
        this.dropView();
        this.playTime = 0;
        this.paused = false;
        this.watchId = undefined;
    }

    reset() {
        this.msg = undefined;
        this.filter = "all";
        this.picked = undefined;
        this.close();
        const btn = document.getElementById("ms-btn");
        if (btn) btn.style.display = "none";
    }

    isOpen() {
        return document.getElementById("ms-overlay")?.style.display === "flex";
    }

    build() {
        if (this.built) return;
        this.built = true;
        const style = document.createElement("style");
        style.textContent = STYLE;
        document.head.appendChild(style);

        const btn = document.createElement("div");
        btn.id = "ms-btn";
        btn.addEventListener("click", () => this.open());
        document.body.appendChild(btn);

        const overlay = document.createElement("div");
        overlay.id = "ms-overlay";
        overlay.innerHTML = `<div id="ms-panel">
            <div id="ms-head">
                <span class="ms-tab" data-tab="board">Scoreboard</span>
                <span class="ms-tab" data-tab="replay">Replays</span>
                <span class="ms-note" id="ms-note"></span>
                <span id="ms-close">✕</span>
            </div>
            <div id="ms-body"></div>
        </div>`;
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) this.close();
        });
        // keys drive the replay, and don't reach the game underneath
        overlay.addEventListener("keydown", (e) => {
            e.stopPropagation();
            this.onKey(e);
        });
        overlay.addEventListener("keyup", (e) => e.stopPropagation());
        overlay.addEventListener("mousedown", (e) => e.stopPropagation());
        document.body.appendChild(overlay);
        overlay.querySelector("#ms-close")!.addEventListener("click", () => this.close());
        for (const t of overlay.querySelectorAll<HTMLElement>(".ms-tab")) {
            t.addEventListener("click", () => {
                this.tab = t.dataset.tab as "board" | "replay";
                this.render();
            });
        }
    }

    open() {
        const overlay = document.getElementById("ms-overlay")!;
        overlay.style.display = "flex";
        const panel = document.getElementById("ms-panel")!;
        panel.tabIndex = 0;
        panel.focus();
        this.render();
    }

    close() {
        const overlay = document.getElementById("ms-overlay");
        if (overlay) overlay.style.display = "none";
        if (document.fullscreenElement?.id === "ms-replay") void document.exitFullscreen();
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.dropView();
    }

    /** frees the replay's renderer (it holds a GL context) */
    dropView() {
        if (this.saving) {
            const { rec } = this.saving;
            this.saving.cancelled = true;
            this.saving = undefined;
            if (rec.state !== "inactive") rec.stop();
        }
        if (this.newReplayWaiting) {
            this.newReplayWaiting = false;
            this.playTime = 0;
        }
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.view?.destroy();
        this.view = undefined;
    }

    /** the tabs, and which replays there are */
    renderHead() {
        const msg = this.msg;
        if (!msg) return;
        for (const t of document.querySelectorAll<HTMLElement>("#ms-head .ms-tab")) {
            t.classList.toggle("on", t.dataset.tab === this.tab);
            if (t.dataset.tab === "replay") t.style.display = msg.clips.length ? "" : "none";
        }
        document.getElementById("ms-note")!.textContent = msg.final ? "Final results" : "Match still going: so far";
        const clips = document.getElementById("ms-clips");
        if (!clips) return;
        clips.innerHTML = msg.clips.length < 2 ? "" : msg.clips
            .map((c) =>
                `<span class="ms-chip ${c.kind === this.clip()?.kind ? "on" : ""}" data-kind="${c.kind}">${
                    CLIP_LABELS[c.kind]
                }</span>`
            )
            .join("");
        for (const chip of clips.querySelectorAll<HTMLElement>("[data-kind]")) {
            chip.addEventListener("click", () => {
                this.picked = Number(chip.dataset.kind) as HighlightKind;
                this.rewind();
                this.render();
            });
        }
    }

    render() {
        const msg = this.msg;
        if (!msg) return;
        if (this.tab === "replay" && !msg.clips.length) this.tab = "board";
        this.renderHead();
        this.dropView();
        if (this.tab === "board") this.renderBoard();
        else this.renderReplay();
    }

    renderBoard() {
        const msg = this.msg!;
        const faction = !!this.map?.getMapDef().gameMode.factionMode;
        const me = msg.players.find((p) => p.id === this.localId);
        const byId = new globalThis.Map(msg.players.map((p) => [p.id, p]));
        const key = this.sortKey;
        const ranked = [...msg.players].sort((a, b) => b[key] - a[key] || b.kills - a.kills || b.damage - a.damage);
        const dot = (p: SummaryPlayer) => `<span class="ms-dot" style="background:${teamColor(p, faction)}"></span>`;

        // the sides: totals, how many are left and who won (click: only their players)
        let html = "";
        if (faction) {
            const ids = [...new Set(msg.players.map((p) => p.teamId))].sort((a, b) => a - b);
            html += `<div id="ms-teams">${
                ids.map((id) => {
                    const t = msg.players.filter((p) => p.teamId === id);
                    const sum = (k: "kills" | "damage") => t.reduce((a, p) => a + p[k], 0);
                    const alive = t.filter((p) => !p.dead).length;
                    return `<div data-filter="${id}" class="${this.filter === id ? "on" : ""}" style="--c:${
                        FACTION_COLORS[id] ?? "#888"
                    }"><b>${FACTION_NAMES[id] ?? `Team ${id}`}${me?.teamId === id ? " (you)" : ""}</b>${
                        msg.winningTeamId === id ? `<span class="ms-won">🏆 Won</span>` : ""
                    }<div class="ms-sub">${sum("kills")} kills · ${
                        sum("damage").toLocaleString("en-US")
                    } damage · ${alive}/${t.length} alive</div></div>`;
                }).join("")
            }</div>`;
        }

        const award = (k: SortKey, label: string, show: (p: SummaryPlayer) => string) => {
            const top = msg.players.reduce((a, b) => b[k] > a[k] ? b : a, msg.players[0]);
            if (!top || top[k] <= 0) return "";
            return `<div><div class="ms-sub">${label}</div><b>${dot(top)}${esc(top.name)}</b><div class="ms-sub">${
                esc(show(top))
            }</div></div>`;
        };
        const using = (p: SummaryPlayer) => p.topWeapon ? ` · mostly ${weaponName(p.topWeapon)}` : "";
        html += `<div id="ms-awards">${award("kills", "Most kills", (p) => `${p.kills} kills${using(p)}`)}${
            award("damage", "Most damage", (p) => `${p.damage.toLocaleString("en-US")} damage`)
        }${award("longestKill", "Longest kill", (p) => `${p.longestKill} m`)}${
            award("damageTaken", "Took the most", (p) => `${p.damageTaken.toLocaleString("en-US")} damage taken`)
        }</div>`;

        const inTeam = (p: SummaryPlayer) => p.teamId === me?.teamId;
        const inSquad = (p: SummaryPlayer) => p.groupId === me?.groupId && inTeam(p);
        const count = (f: (p: SummaryPlayer) => boolean) => msg.players.filter(f).length;
        const squad = me ? count(inSquad) : 0;
        const team = me ? count(inTeam) : 0;
        const chip = (f: Filter, label: string) =>
            `<span class="ms-chip ${this.filter === f ? "on" : ""}" data-filter="${f}">${label}</span>`;
        const others = team > 1 && team > squad || squad > 1;
        html += `<div id="ms-bar">${others ? chip("all", "Everyone") : ""}${
            team > 1 && team > squad ? chip("team", "My team") : ""
        }${squad > 1 ? chip("squad", "My squad") : ""}${
            me
                ? `<span id="ms-you" title="Show me in the list">You: #${
                    ranked.indexOf(me) + 1
                } of ${msg.players.length} · ${me.kills} kill${me.kills === 1 ? "" : "s"} · ${me.damage} damage</span>`
                : ""
        }</div>`;

        const shown = (p: SummaryPlayer) =>
            this.filter === "all" || (this.filter === "team" && inTeam(p)) || (this.filter === "squad" && inSquad(p))
            || this.filter === p.teamId;
        const head = (k: SortKey, label: string, title = "") =>
            `<th class="ms-num" data-sort="${k}" title="${title}">${label}${key === k ? " ▾" : ""}</th>`;
        html += `<table id="ms-table"><thead><tr><th>#</th><th>Player</th>${head("kills", "Kills")}${
            head("damage", "Damage")
        }${head("damageTaken", "Taken", "Damage taken")}${head("longestKill", "Longest", "Longest kill")}${
            head("timeAlive", "Survived")
        }<th>Best weapon</th><th>Killed by</th></tr></thead><tbody>`;
        ranked.forEach((p, i) => {
            if (!shown(p)) return;
            const cls = `${p.id === this.localId ? "ms-me" : ""} ${p.dead ? "ms-dead" : ""}`;
            const killer = byId.get(p.killedBy);
            const weapon = weaponName(p.killedWith);
            const end = !p.dead
                ? "Alive"
                : killer
                ? `${dot(killer)}${esc(killer.name)}${weapon ? ` · ${esc(weapon)}` : ""}`
                : "—";
            html += `<tr class="${cls}"><td>${i + 1}</td><td class="ms-name">${dot(p)}${
                esc(p.name)
            }</td><td class="ms-num">${p.kills}</td><td class="ms-num">${p.damage}</td><td class="ms-num">${p.damageTaken}</td><td class="ms-num">${
                p.longestKill ? `${p.longestKill} m` : "—"
            }</td><td class="ms-num">${humanTime(p.timeAlive)}</td><td>${
                esc(weaponName(p.topWeapon)) || "—"
            }</td><td>${end}</td></tr>`;
        });
        html += "</tbody></table>";
        const body = document.getElementById("ms-body")!;
        body.innerHTML = html;
        for (const th of body.querySelectorAll<HTMLElement>("th[data-sort]")) {
            th.addEventListener("click", () => {
                this.sortKey = th.dataset.sort as SortKey;
                this.renderBoard();
            });
        }
        for (const el of body.querySelectorAll<HTMLElement>("[data-filter]")) {
            el.addEventListener("click", () => {
                const f = el.dataset.filter!;
                const pick = /^\d+$/.test(f) ? Number(f) : (f as Filter);
                // (clicking the side that's already picked goes back to everyone)
                this.filter = pick === this.filter ? "all" : pick;
                this.renderBoard();
            });
        }
        document.getElementById("ms-you")?.addEventListener("click", () => {
            if (me && !shown(me)) {
                this.filter = "all";
                this.renderBoard();
            }
            document.querySelector("#ms-table .ms-me")?.scrollIntoView({ block: "center", behavior: "smooth" });
        });
    }

    duration(h: Highlight) {
        return Math.max(h.frames.length - 1, 1) * h.frameDt;
    }

    renderReplay() {
        const h = this.clip()!;
        const byId = new globalThis.Map(this.msg!.players.map((p) => [p.id, p]));
        const total = this.duration(h);
        const faction = !!this.map?.getMapDef().gameMode.factionMode;
        const kills = h.events
            .map((ev) => `<div class="ms-kill" style="left:${((ev.frame * h.frameDt) / total) * 100}%"></div>`)
            .join("");
        const body = document.getElementById("ms-body")!;
        // (full screen takes the whole #ms-replay: keep the element, or switching replays would leave it)
        let replay = document.getElementById("ms-replay");
        if (!replay) {
            body.innerHTML = "";
            replay = document.createElement("div");
            replay.id = "ms-replay";
            body.appendChild(replay);
        }
        replay.innerHTML = `<div id="ms-clips"></div>
            <div id="ms-title">${esc(this.titleOf(h))}</div>
            <canvas id="ms-canvas"></canvas>
            <div id="ms-seek"><div class="ms-track"></div><div class="ms-fill"></div>${kills}<div class="ms-knob"></div></div>
            <div id="ms-ctrl">
                <span class="ms-b" id="ms-play" title="Play / pause (Space)"></span>
                <span class="ms-b" id="ms-restart" title="From the start (Home)">⏮</span>
                <span class="ms-b" id="ms-back" title="Back a frame (,)">◀|</span>
                <span class="ms-b" id="ms-fwd" title="Forward a frame (.)">|▶</span>
                <span id="ms-time"></span>
                <span class="ms-b" data-speed="0.25">¼×</span>
                <span class="ms-b" data-speed="0.5">½×</span>
                <span class="ms-b" data-speed="1">1×</span>
                <span class="ms-b" data-speed="2">2×</span>
                <span class="ms-b" id="ms-who" title="Whose side to watch from (V), or click a player"></span>
                <span class="ms-b" id="ms-cam" title="Camera (C)"></span>
                <span class="ms-b" id="ms-zoom" title="Zoom (Z)"></span>
                <span class="ms-b" id="ms-slowmo" title="Slow motion on each kill (S)">🎬 Slow-mo</span>
                <span class="ms-b" id="ms-sound" title="Sound (M)"></span>
                <span class="ms-b" id="ms-full" title="Full screen (F)">⛶</span>
                <span class="ms-b" id="ms-save" title="Save the clip as a video file">⬇ Save clip</span>
            </div>
            <div id="ms-keys">Space play/pause · ←/→ 1 s · , . one frame · V or click a player to watch them · C camera · Z zoom · S slow-mo · M sound · F full screen · click the bar to jump</div>`;
        this.renderHead();
        const canvas = document.getElementById("ms-canvas") as HTMLCanvasElement;
        try {
            this.view = new ReplayView(
                canvas,
                h,
                byId,
                this.map,
                this.localId,
                (p) => teamColor(p, faction),
                this.audioManager,
            );
        } catch (err) {
            console.error("replay", err);
            canvas.replaceWith(Object.assign(document.createElement("div"), {
                textContent: "This browser can't draw the replay.",
            }));
            return;
        }
        this.applyCamera();
        const pointed = (e: MouseEvent) => {
            const r = canvas.getBoundingClientRect();
            // (the picture keeps its shape inside the canvas's box)
            const scale = Math.min(r.width / canvas.width, r.height / canvas.height);
            const w = canvas.width * scale;
            const hh = canvas.height * scale;
            return this.view?.playerAt(
                (e.clientX - r.left - (r.width - w) / 2) / w,
                (e.clientY - r.top - (r.height - hh) / 2) / hh,
            );
        };
        canvas.addEventListener("mousemove", (e) => {
            canvas.classList.toggle("ms-pick", pointed(e) !== undefined);
        });
        canvas.addEventListener("click", (e) => {
            const idx = pointed(e);
            if (idx === undefined) this.togglePlay();
            else this.watch(idx);
        });

        const seek = document.getElementById("ms-seek")!;
        const seekTo = (clientX: number) => {
            const r = seek.getBoundingClientRect();
            this.playTime = Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * total;
        };
        seek.addEventListener("pointerdown", (e) => {
            seekTo(e.clientX);
            seek.setPointerCapture(e.pointerId);
            const move = (ev: PointerEvent) => seekTo(ev.clientX);
            const up = () => {
                seek.removeEventListener("pointermove", move);
                seek.removeEventListener("pointerup", up);
            };
            seek.addEventListener("pointermove", move);
            seek.addEventListener("pointerup", up);
        });
        document.getElementById("ms-play")!.addEventListener("click", () => this.togglePlay());
        document.getElementById("ms-restart")!.addEventListener("click", () => {
            this.playTime = 0;
            this.paused = false;
        });
        document.getElementById("ms-back")!.addEventListener("click", () => this.step(-1));
        document.getElementById("ms-fwd")!.addEventListener("click", () => this.step(1));
        for (const b of document.querySelectorAll<HTMLElement>("#ms-ctrl [data-speed]")) {
            b.addEventListener("click", () => {
                this.speed = Number(b.dataset.speed);
            });
        }
        document.getElementById("ms-who")!.addEventListener("click", () => this.watchNext());
        document.getElementById("ms-cam")!.addEventListener("click", () => {
            this.follow = !this.follow;
            this.applyCamera();
        });
        document.getElementById("ms-zoom")!.addEventListener("click", () => {
            this.wide = !this.wide;
            this.applyCamera();
        });
        document.getElementById("ms-slowmo")!.addEventListener("click", () => {
            this.slowmo = !this.slowmo;
        });
        document.getElementById("ms-sound")!.addEventListener("click", () => {
            this.sound = !this.sound;
        });
        document.getElementById("ms-save")!.addEventListener("click", () => this.saveClip());

        document.getElementById("ms-full")!.addEventListener("click", () => this.toggleFullscreen());

        // the star's kills (or their death), for slow motion
        const starIdx = h.ids.indexOf(h.starId);
        const death = h.kind === HighlightKind.Death;
        const killTimes = h.events.filter((e) => (death ? e.victim : e.killer) === starIdx).map((e) =>
            e.frame * h.frameDt
        );

        this.lastTs = performance.now();
        const loop = (ts: number) => {
            const dt = Math.min((ts - this.lastTs) / 1000, 0.1);
            this.lastTs = ts;
            const slow = this.slowmo && killTimes.some((k) => this.playTime > k - 0.35 && this.playTime < k + 0.5);
            const speed = this.speed * (slow ? 0.3 : 1);
            if (!this.paused) {
                this.playTime += dt * speed;
                // like a video: stops at the end
                if (this.playTime >= total) {
                    this.playTime = total;
                    this.paused = true;
                    this.saving?.rec.stop();
                }
            }
            if (this.view) {
                this.view.soundOn = this.sound;
                if (this.view.audio) this.view.audio.rate = speed < 1 ? Math.max(0.6, speed + 0.35) : 1;
            }
            this.view?.render(this.playTime);
            // saving: each frame goes onto the 2D canvas being recorded (recording a WebGL canvas directly
            // comes out empty in some browsers); frames are pushed one by one so none go missing
            if (this.saving) {
                this.saving.copy.getContext("2d")?.drawImage(canvas, 0, 0);
                this.saving.track?.requestFrame();
            }
            this.updateControls(total);
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }

    /**
     * Records the replay from the start into a video file (with its sound) and downloads it. It plays through once
     * as you see it (camera, zoom, slow motion), so the file looks like what's on screen.
     */
    async saveClip() {
        const canvas = document.getElementById("ms-canvas") as HTMLCanvasElement | null;
        const btn = document.getElementById("ms-save");
        const h = this.clip();
        if (this.saving || this.saveStarting || !canvas || !this.view || !h) return;
        if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
            if (btn) btn.textContent = "Can't save here";
            return;
        }
        // a sound track that isn't running (audio not unlocked yet) stalls the recorder and the file comes out
        // empty, so wake it up first and leave the sound out if it won't start
        const replayAudio = this.view.audio;
        if (replayAudio && replayAudio.ctx.state !== "running") {
            this.saveStarting = true;
            await Promise.race([replayAudio.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 500))]);
            this.saveStarting = false;
            if (this.saving || !this.view || this.view.audio !== replayAudio) return;
        }
        const withAudio = replayAudio?.ctx.state === "running";
        const copy = document.createElement("canvas");
        copy.width = canvas.width;
        copy.height = canvas.height;
        copy.style.cssText = "position:fixed;left:-100000px;top:0;pointer-events:none";
        document.body.appendChild(copy);
        copy.getContext("2d")!.drawImage(canvas, 0, 0);
        const video = copy.captureStream(0);
        const track = video.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
        // the sound track is kept even with sound off (it's silent then): some browsers record nothing from a
        // video-only stream
        const audio = withAudio ? replayAudio.capture() : undefined;
        const stream = new MediaStream([...video.getVideoTracks(), ...(audio?.getAudioTracks() ?? [])]);
        // VP8 first: VP9's encoder sometimes gives an empty file the first time it starts up
        const mimeType = (withAudio
            ? ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4"]
            : ["video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm", "video/mp4"])
            .find((t) => MediaRecorder.isTypeSupported(t));
        const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
        const chunks: Blob[] = [];
        const saving = { rec, cancelled: false, copy, track };
        const view = this.view;
        rec.ondataavailable = (e) => {
            if (e.data.size) chunks.push(e.data);
        };
        rec.onstop = () => {
            view.audio?.stopCapture();
            for (const t of video.getTracks()) t.stop();
            copy.remove();
            if (this.saving === saving) this.saving = undefined;
            if (saving.cancelled) return;
            if (this.newReplayWaiting) {
                this.rewind();
                this.paused = true;
                if (this.isOpen()) this.render();
            }
            if (!chunks.length) {
                if (btn) btn.textContent = "Couldn't save";
                return;
            }
            const type = rec.mimeType || "video/webm";
            const blob = new Blob(chunks, { type });
            const star = this.msg?.players.find((p) => p.id === h.starId)?.name ?? "replay";
            const what = h.kind === HighlightKind.Death ? "death" : "best-moment";
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${star.replace(/[^\w-]+/g, "_")}-${what}.${type.includes("mp4") ? "mp4" : "webm"}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        };
        this.saving = saving;
        this.playTime = 0;
        this.paused = false;
        rec.start(250);
    }

    /** follow this player (index into the replay's ids) */
    watch(idx: number) {
        this.watchId = this.clip()?.ids[idx];
        this.follow = true;
        this.applyCamera();
    }

    /** on to the next one worth watching: who the replay is about, who got them, who they got... */
    watchNext() {
        const cast = this.view?.cast() ?? [];
        if (cast.length) this.watch(cast[(cast.indexOf(this.view!.watching) + 1) % cast.length]);
    }

    applyCamera() {
        const view = this.view;
        if (!view) return;
        const idx = this.watchId === undefined ? -1 : view.h.ids.indexOf(this.watchId);
        const watching = idx >= 0 ? idx : view.starIdx;
        if (watching !== view.watching || this.follow !== view.follow) view.cut = true;
        view.watching = watching;
        const who = document.getElementById("ms-who");
        if (who) {
            const killer = view.h.kind === HighlightKind.Death
                && view.h.events.some((e) => e.victim === view.starIdx && e.killer === watching);
            who.textContent = `👁 ${killer ? "Killer: " : ""}${view.nameOf(watching)}`;
            who.classList.toggle("on", watching !== view.starIdx);
        }
        view.follow = this.follow;
        view.viewWidth = this.wide ? VIEW_CLOSE * 1.7 : VIEW_CLOSE;
        const cam = document.getElementById("ms-cam");
        if (cam) cam.textContent = this.follow ? "🎥 Follow" : "🗺 Whole fight";
        const zoom = document.getElementById("ms-zoom");
        if (zoom) {
            zoom.textContent = this.wide ? "🔍 Wide" : "🔍 Close";
            // hidden but keeping its space, so the buttons don't jump around when the camera changes
            zoom.style.visibility = this.follow ? "" : "hidden";
        }
    }

    updateControls(total: number) {
        const slowmo = document.getElementById("ms-slowmo");
        slowmo?.classList.toggle("on", this.slowmo);
        const sound = document.getElementById("ms-sound");
        const soundLabel = this.sound ? "🔊" : "🔇";
        if (sound && sound.textContent !== soundLabel) sound.textContent = soundLabel;
        const save = document.getElementById("ms-save");
        if (save) {
            const label = this.saving
                ? `⏺ Saving ${Math.round((this.playTime / Math.max(total, 0.01)) * 100)}%`
                : /^(Can't|Couldn't)/.test(save.textContent ?? "")
                ? save.textContent
                : "⬇ Save clip";
            if (save.textContent !== label) save.textContent = label;
            save.classList.toggle("on", !!this.saving);
        }
        const frac = total > 0 ? this.playTime / total : 0;
        const fill = document.querySelector<HTMLElement>("#ms-seek .ms-fill");
        const knob = document.querySelector<HTMLElement>("#ms-seek .ms-knob");
        if (fill) fill.style.width = `${frac * 100}%`;
        if (knob) knob.style.left = `${frac * 100}%`;
        const play = document.getElementById("ms-play");
        const label = this.paused ? (this.playTime >= total ? "↺" : "▶") : "❚❚";
        if (play && play.textContent !== label) play.textContent = label;
        const time = document.getElementById("ms-time");
        const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
        if (time) time.textContent = `${fmt(this.playTime)} / ${fmt(total)}`;
        for (const b of document.querySelectorAll<HTMLElement>("#ms-ctrl [data-speed]")) {
            b.classList.toggle("on", Number(b.dataset.speed) === this.speed);
        }
    }

    toggleFullscreen() {
        if (document.fullscreenElement) void document.exitFullscreen();
        else document.getElementById("ms-replay")?.requestFullscreen?.().catch(() => {});
    }

    togglePlay() {
        const h = this.clip();
        if (!h) return;
        // at the end: play again from the start
        if (this.paused && this.playTime >= this.duration(h)) this.playTime = 0;
        this.paused = !this.paused;
    }

    /** one frame back or forward (pauses, like stepping through a video) */
    step(frames: number) {
        const h = this.clip();
        if (!h) return;
        this.paused = true;
        const f = Math.round(this.playTime / h.frameDt) + frames;
        this.playTime = Math.min(Math.max(f, 0), h.frames.length - 1) * h.frameDt;
    }

    onKey(e: KeyboardEvent) {
        if (e.key === "Escape") {
            this.close();
            return;
        }
        const h = this.clip();
        if (this.tab !== "replay" || !h) return;
        const total = this.duration(h);
        switch (e.key) {
            case " ":
            case "k":
                this.togglePlay();
                break;
            case "ArrowLeft":
                this.playTime = Math.max(this.playTime - 1, 0);
                break;
            case "ArrowRight":
                this.playTime = Math.min(this.playTime + 1, total);
                break;
            case ",":
                this.step(-1);
                break;
            case ".":
                this.step(1);
                break;
            case "Home":
                this.playTime = 0;
                break;
            case "v":
                this.watchNext();
                break;
            case "c":
                this.follow = !this.follow;
                this.applyCamera();
                break;
            case "f":
                this.toggleFullscreen();
                break;
            case "s":
                this.slowmo = !this.slowmo;
                break;
            case "m":
                this.sound = !this.sound;
                break;
            case "z":
                this.wide = !this.wide;
                this.applyCamera();
                break;
            default:
                return;
        }
        e.preventDefault();
    }

    titleOf(h: Highlight): string {
        const player = (id: number) => this.msg?.players.find((p) => p.id === id);
        const star = player(h.starId);
        if (h.kind === HighlightKind.Death) {
            const killer = star?.killedBy ? player(star.killedBy)?.name : undefined;
            const weapon = weaponName(star?.killedWith);
            return killer ? `Killed by ${killer}${weapon ? ` with ${weapon}` : ""}` : "How you died";
        }
        const starIdx = h.ids.indexOf(h.starId);
        const theirs = h.events.filter((e) => e.killer === starIdx);
        const mine = h.kind === HighlightKind.Mine || h.starId === this.localId;
        const who = mine ? "You" : star?.name ?? "Someone";
        if (h.kills <= 1 || theirs.length < 2) {
            return `${who}: ${h.kind === HighlightKind.Mine ? "your best kill" : "the best kill of the match"}`;
        }
        const secs = Math.max(1, Math.round((theirs[theirs.length - 1].frame - theirs[0].frame) * h.frameDt));
        return `${who}: ${h.kills} kills in ${secs} second${secs === 1 ? "" : "s"}`;
    }
}

export const matchSummaryUi = new MatchSummaryUi();
