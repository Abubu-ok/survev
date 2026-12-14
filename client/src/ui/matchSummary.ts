import type { Highlight, MatchSummaryMsg, SummaryPlayer } from "../../../shared/net/net.ts";
import type { AudioManager } from "../audioManager.ts";
import type { Map } from "../map.ts";
import { ReplayView, VIEW_CLOSE } from "./replayView.ts";

/**
 * End-of-match stats board (every player's kills, damage and time alive) and a replay of the match's best moment,
 * drawn like the game and played like a video (see ReplayView). A button on the end screen opens it; it fills in
 * further when the final results arrive.
 */

const FACTION_COLORS: Record<number, string> = { 1: "#d33b3b", 2: "#3b6fd3", 3: "#3bb34a", 4: "#e08a2c" };

const STYLE = `
#ms-btn{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:1000;padding:7px 16px;border-radius:6px;
 background:#2e7d32;color:#fff;font:bold 15px Roboto Condensed,Arial,sans-serif;cursor:pointer;display:none;
 box-shadow:0 2px 6px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);user-select:none}
#ms-btn:hover{background:#388e3c}
#ms-overlay{position:fixed;inset:0;z-index:1001;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center}
#ms-panel{background:#1d2127;color:#eee;border-radius:10px;width:min(940px,96vw);max-height:94vh;display:flex;flex-direction:column;
 font:14px Roboto Condensed,Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.6);overflow:hidden;outline:none}
#ms-head{display:flex;align-items:center;gap:6px;padding:10px 12px;background:#14171b}
#ms-head .ms-tab{padding:6px 12px;border-radius:5px;cursor:pointer;background:#2a2f36;font-weight:bold}
#ms-head .ms-tab.on{background:#2e7d32}
#ms-head .ms-note{margin-left:auto;opacity:.65;font-size:12px}
#ms-close{cursor:pointer;font-size:20px;padding:0 6px;opacity:.8}
#ms-body{overflow:auto;padding:8px 12px 12px}
#ms-table{width:100%;border-collapse:collapse}
#ms-table th{position:sticky;top:0;background:#1d2127;text-align:left;font-size:12px;opacity:.7;padding:4px 6px;cursor:pointer}
#ms-table td{padding:4px 6px;border-top:1px solid #2a2f36;white-space:nowrap}
#ms-table td.ms-num{text-align:right}#ms-table th.ms-num{text-align:right}
#ms-table tr.ms-me td{background:#2b3a2c}
#ms-table tr.ms-dead td.ms-name{opacity:.6}
.ms-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:middle}
#ms-replay{display:flex;flex-direction:column;align-items:stretch;gap:6px}
#ms-canvas{width:100%;max-height:calc(94vh - 170px);object-fit:contain;aspect-ratio:16/9;border-radius:6px;background:#000;display:block}
#ms-ctrl{display:flex;gap:5px;align-items:center;flex-wrap:wrap}
#ms-ctrl .ms-b{cursor:pointer;background:#2a2f36;border-radius:5px;padding:4px 8px;font-weight:bold;user-select:none;min-width:18px;text-align:center;white-space:nowrap}
#ms-ctrl .ms-b:hover{background:#363c45}
#ms-ctrl .ms-b.on{background:#2e7d32}
#ms-cam{width:112px}#ms-zoom{width:76px}#ms-save{width:118px}
#ms-time{font:bold 13px monospace;opacity:.85;min-width:104px;text-align:center}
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

export class MatchSummaryUi {
    msg?: MatchSummaryMsg;
    localId = 0;
    map?: Map;
    tab: "board" | "replay" = "board";
    sortKey: "kills" | "damage" | "timeAlive" = "kills";
    built = false;
    raf = 0;
    playTime = 0;
    lastTs = 0;
    paused = false;
    speed = 1;
    follow = true;
    wide = false;
    /** play the replay's sounds */
    sound = true;
    /** slow down for a moment around each of the star's kills */
    slowmo = true;
    view?: ReplayView;
    audioManager?: AudioManager;
    /** a clip being saved to a video file */
    saveStarting = false;
    saving?: { rec: MediaRecorder; cancelled: boolean; copy: HTMLCanvasElement; track?: CanvasCaptureMediaStreamTrack };

    receive(msg: MatchSummaryMsg, localId: number, map: Map, audioManager?: AudioManager) {
        // keep the final board if a late non-final one turns up
        if (this.msg?.final && !msg.final) return;
        const key = (m?: MatchSummaryMsg) =>
            m?.highlight ? `${m.highlight.killerId}/${m.highlight.kills}/${m.highlight.frames.length}` : "";
        const newReplay = !!msg.highlight && key(msg) !== key(this.msg);
        this.msg = msg;
        this.localId = localId;
        this.map = map;
        this.audioManager = audioManager;
        this.build();
        if (newReplay) {
            this.dropView();
            this.playTime = 0;
            this.paused = false;
        }
        const btn = document.getElementById("ms-btn")!;
        btn.style.display = "block";
        btn.textContent = msg.highlight ? "Match stats & best moment" : "Match stats";
        if (this.isOpen()) this.render();
    }

    reset() {
        this.msg = undefined;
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
                <span class="ms-tab" data-tab="replay">Best moment</span>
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
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.dropView();
    }

    /** frees the replay's renderer (it holds a GL context) */
    dropView() {
        if (this.saving) {
            this.saving.cancelled = true;
            this.saving.rec.stop();
        }
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.view?.destroy();
        this.view = undefined;
    }

    render() {
        const msg = this.msg;
        if (!msg) return;
        for (const t of document.querySelectorAll<HTMLElement>("#ms-head .ms-tab")) {
            t.classList.toggle("on", t.dataset.tab === this.tab);
            if (t.dataset.tab === "replay") t.style.display = msg.highlight ? "" : "none";
        }
        if (this.tab === "replay" && !msg.highlight) this.tab = "board";
        document.getElementById("ms-note")!.textContent = msg.final ? "Final results" : "Match still going: so far";
        this.dropView();
        if (this.tab === "board") this.renderBoard();
        else this.renderReplay();
    }

    renderBoard() {
        const msg = this.msg!;
        const faction = !!this.map?.getMapDef().gameMode.factionMode;
        const key = this.sortKey;
        const rows = [...msg.players].sort((a, b) => b[key] - a[key] || b.kills - a.kills || b.damage - a.damage);
        const head = (k: typeof key, label: string) =>
            `<th class="ms-num" data-sort="${k}">${label}${key === k ? " ▾" : ""}</th>`;
        let html = `<table id="ms-table"><thead><tr><th>#</th><th>Player</th>${head("kills", "Kills")}${
            head("damage", "Damage")
        }${head("timeAlive", "Survived")}<th>Status</th></tr></thead><tbody>`;
        rows.forEach((p, i) => {
            const cls = `${p.id === this.localId ? "ms-me" : ""} ${p.dead ? "ms-dead" : ""}`;
            html += `<tr class="${cls}"><td>${i + 1}</td><td class="ms-name"><span class="ms-dot" style="background:${
                teamColor(p, faction)
            }"></span>${
                esc(p.name)
            }</td><td class="ms-num">${p.kills}</td><td class="ms-num">${p.damage}</td><td class="ms-num">${
                humanTime(p.timeAlive)
            }</td><td>${p.dead ? "☠" : "Alive"}</td></tr>`;
        });
        html += "</tbody></table>";
        const body = document.getElementById("ms-body")!;
        body.innerHTML = html;
        for (const th of body.querySelectorAll<HTMLElement>("th[data-sort]")) {
            th.addEventListener("click", () => {
                this.sortKey = th.dataset.sort as typeof key;
                this.renderBoard();
            });
        }
    }

    duration(h: Highlight) {
        return Math.max(h.frames.length - 1, 1) * h.frameDt;
    }

    renderReplay() {
        const h = this.msg!.highlight!;
        const byId = new globalThis.Map(this.msg!.players.map((p) => [p.id, p]));
        const star = byId.get(h.killerId);
        const total = this.duration(h);
        const faction = !!this.map?.getMapDef().gameMode.factionMode;
        const kills = h.events
            .map((ev) => `<div class="ms-kill" style="left:${((ev.frame * h.frameDt) / total) * 100}%"></div>`)
            .join("");
        const body = document.getElementById("ms-body")!;
        body.innerHTML = `<div id="ms-replay">
            <div id="ms-title">${esc(star?.name ?? "Someone")}: ${this.titleOf(h)}</div>
            <canvas id="ms-canvas" width="960" height="540"></canvas>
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
                <span class="ms-b" id="ms-cam" title="Camera (C)"></span>
                <span class="ms-b" id="ms-zoom" title="Zoom (Z)"></span>
                <span class="ms-b" id="ms-slowmo" title="Slow motion on each kill (S)">🎬 Slow-mo kills</span>
                <span class="ms-b" id="ms-sound" title="Sound (M)"></span>
                <span class="ms-b" id="ms-save" title="Save the clip as a video file">⬇ Save clip</span>
            </div>
            <div id="ms-keys">Space play/pause · ←/→ 1 s · , . one frame · C camera · Z zoom · S slow-mo · M sound · click the bar to jump</div>
        </div>`;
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

        // the star's kills, for slow motion
        const starIdx = h.ids.indexOf(h.killerId);
        const killTimes = h.events.filter((e) => e.killer === starIdx).map((e) => e.frame * h.frameDt);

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
        if (this.saving || this.saveStarting || !canvas || !this.view) return;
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
            if (!chunks.length) {
                if (btn) btn.textContent = "Couldn't save";
                return;
            }
            const type = rec.mimeType || "video/webm";
            const blob = new Blob(chunks, { type });
            const star = this.msg?.players.find((p) => p.id === this.msg?.highlight?.killerId)?.name ?? "best";
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${star.replace(/[^\w-]+/g, "_")}-best-moment.${type.includes("mp4") ? "mp4" : "webm"}`;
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

    applyCamera() {
        if (!this.view) return;
        this.view.follow = this.follow;
        this.view.viewWidth = this.wide ? VIEW_CLOSE * 1.7 : VIEW_CLOSE;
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
                ? `⏺ Saving… ${Math.round((this.playTime / Math.max(total, 0.01)) * 100)}%`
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

    togglePlay() {
        const h = this.msg?.highlight;
        if (!h) return;
        // at the end: play again from the start
        if (this.paused && this.playTime >= this.duration(h)) this.playTime = 0;
        this.paused = !this.paused;
    }

    /** one frame back or forward (pauses, like stepping through a video) */
    step(frames: number) {
        const h = this.msg?.highlight;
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
        const h = this.msg?.highlight;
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
            case "c":
                this.follow = !this.follow;
                this.applyCamera();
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
        const starIdx = h.ids.indexOf(h.killerId);
        const theirs = h.events.filter((e) => e.killer === starIdx);
        if (h.kills <= 1 || theirs.length < 2) return "the best kill of the match";
        const secs = Math.max(1, Math.round((theirs[theirs.length - 1].frame - theirs[0].frame) * h.frameDt));
        return `${h.kills} kills in ${secs} second${secs === 1 ? "" : "s"}`;
    }
}

export const matchSummaryUi = new MatchSummaryUi();
