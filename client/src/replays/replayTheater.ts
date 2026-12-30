import { type MapDefKey, MapDefs } from "../../../shared/defs/mapDefs.ts";
import { GameObjectDefs } from "../../../shared/defs/register.ts";
import { TeamMode } from "../../../shared/gameConfig.ts";
import { decodeReplay, type MatchReplay } from "../../../shared/net/matchReplay.ts";
import * as net from "../../../shared/net/net.ts";
import { generateTerrain } from "../../../shared/utils/terrainGen.ts";
import { util } from "../../../shared/utils/util.ts";
import type { AudioManager } from "../audioManager.ts";
import { Map as GameMap } from "../map.ts";
import type { DecalBarn } from "../objects/decal.ts";
import { teamColor } from "../ui/matchSummary.ts";
import { type FreeCam, ReplayView } from "../ui/replayView.ts";
import { closeMatchStats, showMatchStats } from "./matchStats.ts";

/**
 * A whole match played back full screen (see MatchReplay): follow anyone, or fly a free camera anywhere on the map
 * (drag, wheel, WASD), at any speed, with everyone's kills and health alongside and a minimap to jump around on.
 */

const CSS = `
#rt{position:fixed;inset:0;z-index:2000;background:#0d0f12;color:#eee;font-family:Arial,sans-serif;display:flex;
flex-direction:column;user-select:none}
#rt-main{flex:1;display:flex;min-height:0}
#rt-stage{flex:1;position:relative;min-width:0;overflow:hidden;cursor:grab}
#rt-stage.drag{cursor:grabbing}
#rt-canvas{position:absolute;left:0;top:0;display:block}
#rt-side{width:270px;display:flex;flex-direction:column;background:#15181d;border-left:1px solid #262b33;min-height:0}
#rt-info{padding:10px 12px;border-bottom:1px solid #262b33;font-size:13px;line-height:1.45}
#rt-info b{font-size:15px}
#rt-mini{display:block;flex:none;width:230px;height:230px;margin:8px auto;cursor:crosshair;border:1px solid #2c323b;
background:#1d2a16}
#rt-search{margin:0 10px 6px;padding:5px 8px;background:#0f1114;border:1px solid #2c323b;color:#eee;border-radius:4px}
#rt-list{flex:1;overflow-y:auto;padding:0 6px 8px}
.rt-p{display:flex;align-items:center;gap:6px;padding:3px 6px;border-radius:4px;cursor:pointer;font-size:13px}
.rt-p:hover{background:#232830}
.rt-p.on{background:#3a3417;outline:1px solid #ffd400}
.rt-p.dead{opacity:.45}
.rt-p .dot{width:9px;height:9px;border-radius:50%;flex:none}
.rt-p .nm{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rt-p .hp{width:40px;height:5px;background:#333;border-radius:2px;overflow:hidden;flex:none}
.rt-p .hp i{display:block;height:100%;background:#6cd96c}
.rt-p .k{width:26px;text-align:right;font-weight:bold;flex:none}
#rt-bar{padding:6px 12px 10px;background:#15181d;border-top:1px solid #262b33}
#rt-seek{position:relative;height:18px;cursor:pointer;margin-bottom:4px}
#rt-seek .tr{position:absolute;left:0;right:0;top:7px;height:4px;background:#3a4048;border-radius:2px}
#rt-seek .fl{position:absolute;left:0;top:7px;height:4px;background:#ffd400;border-radius:2px}
#rt-seek .kn{position:absolute;top:3px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff}
#rt-seek .kl{position:absolute;top:2px;width:2px;height:14px;margin-left:-1px;background:#e53935;opacity:.55}
#rt-seek .kl.me{background:#ffd400;opacity:1;width:3px}
#rt-ctrl{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.rt-b{padding:4px 9px;background:#262b33;border-radius:4px;cursor:pointer;font-size:13px;white-space:nowrap}
.rt-b:hover{background:#323844}
.rt-b.on{background:#ffd400;color:#111}
#rt-time{font:bold 13px monospace;min-width:120px;text-align:center}
#rt-who{flex:1;text-align:center;font-size:13px;opacity:.85;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#rt-keys{font-size:11px;opacity:.5;margin-top:4px}
#rt-err{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:16px}
`;

const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
/** world units across the view when following someone, at first (wider than the game's 1x) */
const FOLLOW_WIDTH = 110;
const MIN_WIDTH = 30;

function clock(s: number) {
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function esc(s: string) {
    return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** The map a replay happened on, built from its MapMsg like the game does (without a camera or particles). */
function buildMap(bytes: Uint8Array): GameMap | undefined {
    try {
        const s = new net.MsgStream(bytes);
        if (s.deserializeMsgType() !== net.MsgType.Map) return undefined;
        const msg = new net.MapMsg();
        msg.deserialize(s.getStream());
        const def = MapDefs[msg.mapName as MapDefKey];
        if (!def) return undefined;
        const map = new GameMap(undefined as unknown as DecalBarn);
        map.mapName = msg.mapName;
        map.mapDef = util.cloneDeep(def);
        map.factionMode = !!def.gameMode.factionMode;
        map.seed = msg.seed;
        map.width = msg.width;
        map.height = msg.height;
        map.terrain = generateTerrain(msg.width, msg.height, msg.shoreInset, msg.grassInset, msg.rivers, msg.seed);
        map.mapData = { places: msg.places, objects: msg.objects, groundPatches: msg.groundPatches };
        map.mapLoaded = true;
        return map;
    } catch (err) {
        console.error("Couldn't build the replay's map:", err);
        return undefined;
    }
}

export function modeName(teamMode: number, mapName: string) {
    const team = teamMode === TeamMode.Squad ? "Squad" : teamMode === TeamMode.Duo ? "Duo" : "Solo";
    const map = mapName === "main" ? "" : ` · ${mapName.replace(/_/g, " ")}`;
    return `${team}${map}`;
}

export class ReplayTheater {
    root: HTMLDivElement;
    replay: MatchReplay;
    view?: ReplayView;
    map?: GameMap;
    time = 0;
    playing = true;
    speed = 1;
    duration: number;
    raf = 0;
    last = 0;
    /** following someone (index into the replay's ids), or flying free */
    followIdx = -1;
    free?: FreeCam;
    followWidth = FOLLOW_WIDTH;
    keys = new Set<string>();
    /** kills by each player: the frames they happened at */
    killFrames: number[][] = [];
    names: string[];
    colors: string[];
    filter = "";
    listAt = 0;
    closed = false;
    mapW: number;
    mapH: number;
    /** the minimap's ground, drawn once */
    miniBg?: HTMLCanvasElement;

    constructor(
        bytes: Uint8Array,
        readonly opts: { youId?: number; title?: string; audioManager?: AudioManager; onClose?: () => void } = {},
    ) {
        this.replay = decodeReplay(bytes);
        const { clip, board, meta } = this.replay;
        this.duration = Math.max(clip.frames.length - 1, 0) * clip.frameDt;
        this.map = buildMap(this.replay.map);
        this.mapW = this.map?.width ?? 1024;
        this.mapH = this.map?.height ?? 1024;
        const byId = new Map(board.map((b) => [b.id, b]));
        const faction = !!this.map?.factionMode;
        this.names = clip.ids.map((id) => byId.get(id)?.name ?? `#${id}`);
        this.colors = clip.ids.map((id) => {
            const p = byId.get(id);
            return p ? teamColor(p, faction) : "#999";
        });
        this.killFrames = clip.ids.map(() => []);
        for (const e of clip.events) if (e.killer >= 0) this.killFrames[e.killer]?.push(e.frame);

        if (!document.getElementById("rt-css")) {
            const style = document.createElement("style");
            style.id = "rt-css";
            style.textContent = CSS;
            document.head.appendChild(style);
        }
        this.root = document.createElement("div");
        this.root.id = "rt";
        this.root.innerHTML = `
            <div id="rt-main">
                <div id="rt-stage"><canvas id="rt-canvas"></canvas></div>
                <div id="rt-side">
                    <div id="rt-info">
                        <b>${esc(opts.title ?? "Match replay")}</b><br>
                        ${esc(modeName(meta.teamMode, meta.mapName))} · ${clock(meta.duration)} ·
                        ${new Date(meta.startedAt).toLocaleString()}<br>
                        <span id="rt-alive"></span>
                    </div>
                    <canvas id="rt-mini" width="230" height="230"></canvas>
                    <input id="rt-search" placeholder="Find a player..." spellcheck="false">
                    <div id="rt-list"></div>
                </div>
            </div>
            <div id="rt-bar">
                <div id="rt-seek"><div class="tr"></div><div class="fl"></div><div class="kn"></div></div>
                <div id="rt-ctrl">
                    <span class="rt-b" id="rt-play">❚❚</span>
                    <span id="rt-time"></span>
                    ${
            SPEEDS.map((s) => `<span class="rt-b" data-speed="${s}">${s === 0.25 ? "¼" : s === 0.5 ? "½" : s}×</span>`)
                .join("")
        }
                    <span id="rt-who"></span>
                    <span class="rt-b" id="rt-free" title="Fly the camera yourself (F)">🎥 Free cam</span>
                    <span class="rt-b" id="rt-whole" title="See the whole map (M)">🗺 Whole map</span>
                    <span class="rt-b" id="rt-layer" title="Above or below ground, for the free camera (L)">⬆ Above</span>
                    <span class="rt-b" id="rt-names" title="Everyone's name (N)">Names</span>
                    <span class="rt-b" id="rt-stats" title="Everyone's stats (T)">📊 Stats</span>
                    <span class="rt-b" id="rt-sound" title="Sound (S)">🔊</span>
                    <span class="rt-b" id="rt-full" title="Full screen">⛶</span>
                    <span class="rt-b" id="rt-close" title="Close (Esc)">✕ Close</span>
                </div>
                <div id="rt-keys">Space play/pause · ←/→ 5 s (Shift: 30 s) · , . one frame · −/+ speed · click a player to
                follow them · drag / WASD to fly, wheel to zoom · [ ] previous/next player · F free cam · M whole map ·
                L above/below ground · N names · T stats · Esc close</div>
            </div>`;
        document.body.appendChild(this.root);

        const canvas = this.$<HTMLCanvasElement>("#rt-canvas");
        const stage = this.$("#rt-stage");
        try {
            this.view = new ReplayView(
                canvas,
                clip,
                byId,
                this.map,
                opts.youId ?? 0,
                (p) => teamColor(p, faction),
                opts.audioManager,
                { width: Math.max(stage.clientWidth, 320), height: Math.max(stage.clientHeight, 180) },
            );
        } catch (err) {
            console.error("Couldn't open the replay:", err);
            stage.innerHTML = `<div id="rt-err">This replay couldn't be shown (${esc(String(err))}).</div>`;
        }
        const you = opts.youId ? clip.ids.indexOf(opts.youId) : -1;
        this.follow(you >= 0 ? you : Math.max(clip.ids.indexOf(meta.starId), 0));
        this.buildSeek();
        this.bind();
        this.resize();
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.loop);
    }

    $<T extends HTMLElement = HTMLElement>(sel: string) {
        return this.root.querySelector(sel) as T;
    }

    close() {
        if (this.closed) return;
        this.closed = true;
        closeMatchStats();
        cancelAnimationFrame(this.raf);
        window.removeEventListener("keydown", this.onKeyDown, true);
        window.removeEventListener("keyup", this.onKeyUp, true);
        window.removeEventListener("resize", this.resize);
        if (document.fullscreenElement === this.root) void document.exitFullscreen();
        this.view?.destroy();
        this.root.remove();
        this.opts.onClose?.();
    }

    follow(idx: number) {
        if (idx < 0) return;
        this.followIdx = idx;
        this.free = undefined;
        if (this.view) {
            this.view.freeCam = undefined;
            this.view.follow = true;
            this.view.watching = idx;
            this.view.viewWidth = this.followWidth;
            this.view.cut = true;
        }
        this.listAt = 0;
    }

    /** flies free from where the camera is (or `at`) */
    goFree(at?: { x: number; y: number }, width?: number) {
        const cam = this.view?.cam;
        this.free = {
            x: at?.x ?? cam?.x ?? this.mapW / 2,
            y: at?.y ?? cam?.y ?? this.mapH / 2,
            width: width ?? this.view?.viewWidth ?? FOLLOW_WIDTH,
            layer: this.free?.layer ?? ((this.view?.viewLayer ?? 0) & 1),
        };
        this.followIdx = -1;
        if (this.view) {
            this.view.freeCam = this.free;
            this.view.follow = false;
        }
        this.listAt = 0;
    }

    wholeMap() {
        const aspect = (this.view?.W ?? 16) / (this.view?.H ?? 9);
        this.goFree({ x: this.mapW / 2, y: this.mapH / 2 }, Math.max(this.mapW, this.mapH * aspect) * 1.05);
    }

    zoom(factor: number) {
        const maxW = Math.max(this.mapW, this.mapH) * 1.6;
        if (this.free) this.free.width = Math.min(Math.max(this.free.width * factor, MIN_WIDTH), maxW);
        else if (this.view) {
            this.followWidth = Math.min(Math.max(this.followWidth * factor, MIN_WIDTH), 400);
            this.view.viewWidth = this.followWidth;
        }
    }

    seek(t: number) {
        this.time = Math.min(Math.max(t, 0), this.duration);
    }

    /** screen point in the stage -> map position */
    toWorld(sx: number, sy: number) {
        const w = this.view!.world;
        const k = w.scale.x;
        return { x: (sx - w.position.x) / k, y: -(sy - w.position.y) / k };
    }

    resize = () => {
        const stage = this.$("#rt-stage");
        const w = Math.max(stage.clientWidth, 320);
        const h = Math.max(stage.clientHeight, 180);
        const canvas = this.$<HTMLCanvasElement>("#rt-canvas");
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        this.view?.resize(w, h);
    };

    buildSeek() {
        const seek = this.$("#rt-seek");
        const clip = this.replay.clip;
        const you = this.opts.youId ? clip.ids.indexOf(this.opts.youId) : -1;
        const dur = Math.max(this.duration, 0.001);
        let html = "";
        for (const e of clip.events) {
            const left = ((e.frame * clip.frameDt) / dur) * 100;
            const mine = you >= 0 && (e.killer === you || e.victim === you);
            html += `<div class="kl${mine ? " me" : ""}" style="left:${left.toFixed(2)}%"></div>`;
        }
        seek.insertAdjacentHTML("beforeend", html);
    }

    bind() {
        const stage = this.$("#rt-stage");
        let drag: { x: number; y: number; moved: boolean } | undefined;
        stage.addEventListener("mousedown", (e) => {
            if (e.button !== 0) return;
            drag = { x: e.offsetX, y: e.offsetY, moved: false };
        });
        window.addEventListener("mouseup", () => {
            stage.classList.remove("drag");
        });
        stage.addEventListener("mousemove", (e) => {
            if (!drag || !(e.buttons & 1) || !this.view) return;
            const dx = e.offsetX - drag.x;
            const dy = e.offsetY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 4) return;
            if (!drag.moved) {
                drag.moved = true;
                stage.classList.add("drag");
                if (!this.free) this.goFree();
            }
            const k = this.view.world.scale.x;
            this.free!.x -= dx / k;
            this.free!.y += dy / k;
            drag.x = e.offsetX;
            drag.y = e.offsetY;
        });
        stage.addEventListener("click", (e) => {
            if (drag?.moved || !this.view) return;
            const idx = this.view.playerAt(e.offsetX / this.view.W, e.offsetY / this.view.H);
            if (idx !== undefined) this.follow(idx);
        });
        stage.addEventListener("dblclick", (e) => {
            if (!this.view) return;
            this.goFree(this.toWorld(e.offsetX, e.offsetY));
        });
        stage.addEventListener(
            "wheel",
            (e) => {
                e.preventDefault();
                // (a free camera zooms towards the mouse)
                if (this.free && this.view) {
                    const before = this.toWorld(e.offsetX, e.offsetY);
                    this.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15);
                    const k = this.view.W / this.free.width;
                    this.free.x = before.x - (e.offsetX - this.view.W / 2) / k;
                    this.free.y = before.y + (e.offsetY - this.view.H / 2) / k;
                } else this.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15);
            },
            { passive: false },
        );

        const mini = this.$<HTMLCanvasElement>("#rt-mini");
        const miniJump = (e: MouseEvent) => {
            const x = (e.offsetX / mini.clientWidth) * this.mapW;
            const y = (1 - e.offsetY / mini.clientHeight) * this.mapH;
            this.goFree({ x, y }, this.free?.width ?? this.followWidth);
        };
        mini.addEventListener("mousedown", miniJump);
        mini.addEventListener("mousemove", (e) => {
            if (e.buttons & 1) miniJump(e);
        });

        const seek = this.$("#rt-seek");
        const seekTo = (e: MouseEvent) => {
            const r = seek.getBoundingClientRect();
            this.seek(((e.clientX - r.left) / r.width) * this.duration);
        };
        seek.addEventListener("mousedown", seekTo);
        seek.addEventListener("mousemove", (e) => {
            if (e.buttons & 1) seekTo(e);
        });

        this.$("#rt-play").onclick = () => this.togglePlay();
        for (const b of this.root.querySelectorAll<HTMLElement>("[data-speed]")) {
            b.onclick = () => {
                this.speed = Number(b.dataset.speed);
            };
        }
        this.$("#rt-free").onclick =
            () => (this.free ? this.follow(Math.max(this.view?.watching ?? 0, 0)) : this.goFree());
        this.$("#rt-whole").onclick = () => this.wholeMap();
        this.$("#rt-layer").onclick = () => this.toggleLayer();
        this.$("#rt-names").onclick = () => {
            if (this.view) this.view.allNames = !this.view.allNames;
        };
        this.$("#rt-sound").onclick = () => {
            if (this.view) this.view.soundOn = !this.view.soundOn;
        };
        this.$("#rt-full").onclick = () => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void this.root.requestFullscreen?.();
        };
        this.$("#rt-close").onclick = () => this.close();
        this.$("#rt-stats").onclick = () => {
            const { meta, board } = this.replay;
            showMatchStats({
                gameId: meta.gameId,
                mapName: meta.mapName,
                teamMode: meta.teamMode,
                startedAt: meta.startedAt,
                duration: meta.duration,
                winningTeamId: meta.winningTeamId,
                board,
                youId: this.opts.youId,
            });
        };
        const search = this.$<HTMLInputElement>("#rt-search");
        search.oninput = () => {
            this.filter = search.value.trim().toLowerCase();
            this.listAt = 0;
        };
        this.$("#rt-list").addEventListener("click", (e) => {
            const row = (e.target as HTMLElement).closest<HTMLElement>("[data-idx]");
            if (row) this.follow(Number(row.dataset.idx));
        });

        window.addEventListener("keydown", this.onKeyDown, true);
        window.addEventListener("keyup", this.onKeyUp, true);
        window.addEventListener("resize", this.resize);
        document.addEventListener("fullscreenchange", () => setTimeout(this.resize, 50));
    }

    togglePlay() {
        if (!this.playing && this.time >= this.duration) this.time = 0;
        this.playing = !this.playing;
    }

    toggleLayer() {
        if (!this.free) this.goFree();
        this.free!.layer = this.free!.layer ? 0 : 1;
    }

    /** next or previous player in the list (as it's sorted now) */
    step(dir: number) {
        const order = this.order();
        if (!order.length) return;
        const at = order.indexOf(this.followIdx);
        this.follow(order[(at + dir + order.length) % order.length]);
    }

    onKeyDown = (e: KeyboardEvent) => {
        if (this.closed) return;
        // (typing in the search box)
        if (e.target instanceof HTMLInputElement && e.key !== "Escape") return;
        if (e.key === "Escape" && closeMatchStats()) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        const frame = this.replay.clip.frameDt;
        let used = true;
        switch (e.key) {
            case " ":
                this.togglePlay();
                break;
            case "ArrowLeft":
                this.seek(this.time - (e.shiftKey ? 30 : 5));
                break;
            case "ArrowRight":
                this.seek(this.time + (e.shiftKey ? 30 : 5));
                break;
            case ",":
                this.playing = false;
                this.seek(this.time - frame);
                break;
            case ".":
                this.playing = false;
                this.seek(this.time + frame);
                break;
            case "-":
            case "_":
                this.speed = SPEEDS[Math.max(SPEEDS.indexOf(this.speed) - 1, 0)];
                break;
            case "+":
            case "=":
                this.speed = SPEEDS[Math.min(SPEEDS.indexOf(this.speed) + 1, SPEEDS.length - 1)];
                break;
            case "[":
                this.step(-1);
                break;
            case "]":
                this.step(1);
                break;
            case "f":
            case "F":
                this.$("#rt-free").click();
                break;
            case "m":
            case "M":
                this.wholeMap();
                break;
            case "l":
            case "L":
                this.toggleLayer();
                break;
            case "n":
            case "N":
                this.$("#rt-names").click();
                break;
            case "t":
            case "T":
                if (!closeMatchStats()) this.$("#rt-stats").click();
                break;
            case "Escape":
                if (document.fullscreenElement) used = false;
                else this.close();
                break;
            default:
                if (/^[wasd]$/i.test(e.key) || e.key === "ArrowUp" || e.key === "ArrowDown") {
                    this.keys.add(e.key.toLowerCase());
                    if (e.key.toLowerCase() === "s" && !this.free && !e.repeat) {
                        // (S: sound, unless flying)
                        this.keys.delete("s");
                        this.$("#rt-sound").click();
                    }
                } else used = false;
        }
        if (used) {
            e.preventDefault();
            e.stopPropagation();
        }
    };

    onKeyUp = (e: KeyboardEvent) => {
        this.keys.delete(e.key.toLowerCase());
    };

    loop = (now: number) => {
        if (this.closed) return;
        const dt = Math.min((now - this.last) / 1000, 0.25);
        this.last = now;
        if (this.playing) {
            this.time += dt * this.speed;
            if (this.time >= this.duration) {
                this.time = this.duration;
                this.playing = false;
            }
        }
        // flying with the keys: faster the wider the view
        if (this.free && this.keys.size) {
            const v = this.free.width * 0.9 * dt;
            if (this.keys.has("w") || this.keys.has("arrowup")) this.free.y += v;
            if (this.keys.has("s") || this.keys.has("arrowdown")) this.free.y -= v;
            if (this.keys.has("a")) this.free.x -= v;
            if (this.keys.has("d")) this.free.x += v;
        }
        if (this.free) {
            this.free.x = Math.min(Math.max(this.free.x, -50), this.mapW + 50);
            this.free.y = Math.min(Math.max(this.free.y, -50), this.mapH + 50);
        }
        try {
            this.view?.render(this.time);
        } catch (err) {
            console.error("Replay draw failed:", err);
        }
        this.drawUi(now);
        this.raf = requestAnimationFrame(this.loop);
    };

    /** players in list order: alive first, then most kills */
    order(): number[] {
        const { i } = this.view?.frameAt(this.time) ?? { i: 0 };
        const frame = this.replay.clip.frames[i] ?? [];
        const alive = new Set(frame.map((e) => e.idx));
        const kills = (idx: number) => this.killFrames[idx].filter((f) => f <= i).length;
        return this.names
            .map((_, idx) => idx)
            .filter((idx) => !this.filter || this.names[idx].toLowerCase().includes(this.filter))
            .sort((a, b) => +alive.has(b) - +alive.has(a) || kills(b) - kills(a) || a - b);
    }

    drawUi(now: number) {
        const clip = this.replay.clip;
        const dur = Math.max(this.duration, 0.001);
        const pct = (this.time / dur) * 100;
        this.$("#rt-seek .fl").style.width = `${pct}%`;
        this.$("#rt-seek .kn").style.left = `${pct}%`;
        this.$("#rt-time").textContent = `${clock(this.time)} / ${clock(this.duration)}`;
        this.$("#rt-play").textContent = this.playing ? "❚❚" : "▶";
        for (const b of this.root.querySelectorAll<HTMLElement>("[data-speed]")) {
            b.classList.toggle("on", Number(b.dataset.speed) === this.speed);
        }
        this.$("#rt-free").classList.toggle("on", !!this.free);
        this.$("#rt-names").classList.toggle("on", !!this.view?.allNames);
        this.$("#rt-sound").textContent = this.view?.soundOn ? "🔊" : "🔇";
        this.$("#rt-layer").textContent = this.free?.layer ? "⬇ Below" : "⬆ Above";
        this.$("#rt-who").textContent = this.free
            ? `Free camera · ${Math.round(this.free.width)} wide`
            : `Following ${this.names[this.followIdx] ?? ""}`;

        this.drawMini();
        // the list: a few times a second is plenty
        if (now - this.listAt < 250) return;
        this.listAt = now;
        const { i } = this.view?.frameAt(this.time) ?? { i: 0 };
        const frame = clip.frames[i] ?? [];
        const byIdx = new Map(frame.map((e) => [e.idx, e]));
        this.$("#rt-alive").textContent = `${frame.length} alive`;
        let html = "";
        for (const idx of this.order()) {
            const e = byIdx.get(idx);
            const kills = this.killFrames[idx].filter((f) => f <= i).length;
            const hp = e ? Math.max(0, Math.min(100, e.health)) : 0;
            const you = this.opts.youId && clip.ids[idx] === this.opts.youId ? " (you)" : "";
            const weapon = e && clip.strings[e.weapon]
                ? (GameObjectDefs.typeToDefSafe(clip.strings[e.weapon]) as { name?: string } | undefined)?.name ?? ""
                : "";
            html += `<div class="rt-p${e ? "" : " dead"}${idx === this.followIdx ? " on" : ""}" data-idx="${idx}"
                title="${esc(weapon)}"><span class="dot" style="background:${this.colors[idx]}"></span>
                <span class="nm">${e ? "" : "☠ "}${esc(this.names[idx])}${you}</span>
                <span class="hp"><i style="width:${hp}%;background:${
                e?.downed ? "#ff3b3b" : hp > 30 ? "#6cd96c" : "#ff5a3b"
            }"></i></span><span class="k">${kills}</span></div>`;
        }
        const list = this.$("#rt-list");
        if (list.innerHTML !== html) list.innerHTML = html;
    }

    /** The minimap's ground: sea, beach, grass, rivers and buildings, like the game's map. */
    drawMiniGround(W: number, H: number, px: (x: number) => number, py: (y: number) => number): HTMLCanvasElement {
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const g = c.getContext("2d")!;
        const colors = this.map?.getMapDef().biome.colors;
        const hex = (n?: number) => `#${(n ?? 0).toString(16).padStart(6, "0")}`;
        const poly = (pts: Array<{ x: number; y: number }>, color: string) => {
            if (!pts.length) return;
            g.fillStyle = color;
            g.beginPath();
            pts.forEach((p, i) => (i ? g.lineTo(px(p.x), py(p.y)) : g.moveTo(px(p.x), py(p.y))));
            g.closePath();
            g.fill();
        };
        g.fillStyle = hex(colors?.water ?? 0x3282ab);
        g.fillRect(0, 0, W, H);
        const terrain = this.map?.terrain;
        if (terrain) {
            poly(terrain.shore, hex(colors?.beach ?? 0xcdb35b));
            poly(terrain.grass, hex(colors?.grass ?? 0x80af49));
            for (const r of terrain.rivers) {
                poly(r.shorePoly, hex(colors?.riverbank ?? 0x905e24));
                poly(r.waterPoly, hex(colors?.water ?? 0x3282ab));
            }
        } else {
            g.fillStyle = hex(colors?.grass ?? 0x80af49);
            g.fillRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
        }
        // buildings, as dark blocks
        g.fillStyle = "rgba(40,30,20,0.55)";
        for (const b of this.replay.clip.buildings) g.fillRect(px(b.x) - 2, py(b.y) - 2, 4, 4);
        return c;
    }

    drawMini() {
        const c = this.$<HTMLCanvasElement>("#rt-mini");
        const g = c.getContext("2d");
        if (!g) return;
        const W = c.width;
        const H = c.height;
        const sx = W / this.mapW;
        const sy = H / this.mapH;
        const px = (x: number) => x * sx;
        const py = (y: number) => H - y * sy;
        this.miniBg ??= this.drawMiniGround(W, H, px, py);
        g.drawImage(this.miniBg, 0, 0);
        // the safe zone
        const view = this.view;
        if (view) {
            const list = this.replay.clip.gas;
            const f = Math.min(Math.max(this.time / (this.replay.clip.frameDt * net.GAS_EVERY), 0), list.length - 1);
            const a = list[Math.floor(f)];
            const b = list[Math.min(Math.floor(f) + 1, list.length - 1)];
            const k = f - Math.floor(f);
            const gx = a.x + (b.x - a.x) * k;
            const gy = a.y + (b.y - a.y) * k;
            const gr = a.rad + (b.rad - a.rad) * k;
            if (gr > 0) {
                g.save();
                g.beginPath();
                g.rect(0, 0, W, H);
                g.arc(px(gx), py(gy), gr * sx, 0, Math.PI * 2, true);
                g.fillStyle = "rgba(255,0,0,0.28)";
                g.fill("evenodd");
                g.restore();
                g.strokeStyle = "#fff";
                g.lineWidth = 1;
                g.beginPath();
                g.arc(px(gx), py(gy), gr * sx, 0, Math.PI * 2);
                g.stroke();
            }
        }
        // everyone alive
        const { i } = view?.frameAt(this.time) ?? { i: 0 };
        for (const e of this.replay.clip.frames[i] ?? []) {
            g.fillStyle = e.idx === this.followIdx ? "#ffd400" : this.colors[e.idx];
            const r = e.idx === this.followIdx ? 3.5 : 2.2;
            g.beginPath();
            g.arc(px(e.x), py(e.y), r, 0, Math.PI * 2);
            g.fill();
        }
        // what the camera sees
        if (view?.cam) {
            const k = view.world.scale.x;
            const w = view.W / k;
            const h = view.H / k;
            g.strokeStyle = "#fff";
            g.lineWidth = 1;
            g.strokeRect(px(view.cam.x - w / 2), py(view.cam.y + h / 2), w * sx, h * sy);
        }
    }
}

/** Opens a replay file (not gzipped) full screen. */
export function openReplay(bytes: Uint8Array, opts: ConstructorParameters<typeof ReplayTheater>[1] = {}) {
    return new ReplayTheater(bytes, opts);
}
