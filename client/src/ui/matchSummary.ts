import type { Highlight, MatchSummaryMsg, SummaryPlayer } from "../../../shared/net/net.ts";
import { collider } from "../../../shared/utils/collider.ts";
import { math } from "../../../shared/utils/math.ts";
import { v2 } from "../../../shared/utils/v2.ts";
import type { Map } from "../map.ts";

/**
 * End-of-match stats board (every player's kills, damage and time alive) and a short top-down replay of the
 * match's best moment. A button on the end screen opens it; it fills in further when the final results arrive.
 */

const FACTION_COLORS: Record<number, string> = { 1: "#d33b3b", 2: "#3b6fd3", 3: "#3bb34a", 4: "#e08a2c" };

const STYLE = `
#ms-btn{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:1000;padding:7px 16px;border-radius:6px;
 background:#2e7d32;color:#fff;font:bold 15px Roboto Condensed,Arial,sans-serif;cursor:pointer;display:none;
 box-shadow:0 2px 6px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);user-select:none}
#ms-btn:hover{background:#388e3c}
#ms-overlay{position:fixed;inset:0;z-index:1001;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center}
#ms-panel{background:#1d2127;color:#eee;border-radius:10px;width:min(620px,94vw);max-height:90vh;display:flex;flex-direction:column;
 font:14px Roboto Condensed,Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.6);overflow:hidden}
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
#ms-replay{display:flex;flex-direction:column;align-items:center;gap:8px}
#ms-canvas{width:min(560px,86vw,60vh);height:auto;aspect-ratio:1;border-radius:6px;background:#000}
#ms-ctrl{display:flex;gap:8px;align-items:center}
#ms-ctrl span{cursor:pointer;background:#2a2f36;border-radius:5px;padding:4px 10px;font-weight:bold}
#ms-title{font-weight:bold;font-size:16px}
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
    backdrop?: HTMLCanvasElement;

    receive(msg: MatchSummaryMsg, localId: number, map: Map) {
        // keep the final board if a late non-final one turns up
        if (this.msg?.final && !msg.final) return;
        const newReplay = !!msg.highlight && msg.highlight.killerId !== this.msg?.highlight?.killerId;
        this.msg = msg;
        this.localId = localId;
        this.map = map;
        this.build();
        if (newReplay) {
            this.backdrop = undefined;
            this.playTime = 0;
        }
        const btn = document.getElementById("ms-btn")!;
        btn.style.display = "block";
        btn.textContent = msg.highlight ? "Match stats & best moment" : "Match stats";
        if (this.isOpen()) this.render();
    }

    reset() {
        this.msg = undefined;
        this.backdrop = undefined;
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
        // keep keys (and clicks) from reaching the game underneath
        overlay.addEventListener("keydown", (e) => e.stopPropagation());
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
        this.render();
    }

    close() {
        const overlay = document.getElementById("ms-overlay");
        if (overlay) overlay.style.display = "none";
        cancelAnimationFrame(this.raf);
        this.raf = 0;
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
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        if (this.tab === "board") this.renderBoard();
        else this.renderReplay();
    }

    renderBoard() {
        const msg = this.msg!;
        const faction = !!this.map?.getMapDef().gameMode.factionMode;
        const key = this.sortKey;
        const rows = [...msg.players].sort((a, b) =>
            b[key] - a[key] || b.kills - a.kills || b.damage - a.damage
        );
        const head = (k: typeof key, label: string) =>
            `<th class="ms-num" data-sort="${k}">${label}${key === k ? " ▾" : ""}</th>`;
        let html = `<table id="ms-table"><thead><tr><th>#</th><th>Player</th>${head("kills", "Kills")}${
            head("damage", "Damage")
        }${head("timeAlive", "Survived")}<th>Status</th></tr></thead><tbody>`;
        rows.forEach((p, i) => {
            const cls = `${p.id === this.localId ? "ms-me" : ""} ${p.dead ? "ms-dead" : ""}`;
            html += `<tr class="${cls}"><td>${i + 1}</td><td class="ms-name"><span class="ms-dot" style="background:${
                teamColor(p, faction)
            }"></span>${esc(p.name)}</td><td class="ms-num">${p.kills}</td><td class="ms-num">${p.damage}</td><td class="ms-num">${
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

    renderReplay() {
        const h = this.msg!.highlight!;
        const byId = new globalThis.Map(this.msg!.players.map((p) => [p.id, p]));
        const star = byId.get(h.killerId);
        const body = document.getElementById("ms-body")!;
        body.innerHTML = `<div id="ms-replay">
            <div id="ms-title">${esc(star?.name ?? "Someone")}: ${this.titleOf(h)}</div>
            <canvas id="ms-canvas" width="560" height="560"></canvas>
            <div id="ms-ctrl"><span id="ms-play">❚❚</span><span id="ms-restart">↺</span><span id="ms-speed">1×</span></div>
        </div>`;
        const play = document.getElementById("ms-play")!;
        play.textContent = this.paused ? "▶" : "❚❚";
        play.addEventListener("click", () => {
            this.paused = !this.paused;
            play.textContent = this.paused ? "▶" : "❚❚";
        });
        document.getElementById("ms-restart")!.addEventListener("click", () => {
            this.playTime = 0;
        });
        const speedBtn = document.getElementById("ms-speed")!;
        speedBtn.textContent = `${this.speed}×`;
        speedBtn.addEventListener("click", () => {
            this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 2 : 1;
            speedBtn.textContent = `${this.speed}×`;
        });
        const canvas = document.getElementById("ms-canvas") as HTMLCanvasElement;
        const view = this.viewOf(h);
        this.lastTs = performance.now();
        const loop = (ts: number) => {
            const dt = Math.min((ts - this.lastTs) / 1000, 0.1);
            this.lastTs = ts;
            const total = h.frames.length * h.frameDt;
            if (!this.paused) {
                this.playTime += dt * this.speed;
                // a short pause on the last frame, then round again
                if (this.playTime > total + 1.5) this.playTime = 0;
            }
            this.drawFrame(canvas, h, view, Math.min(this.playTime, total - h.frameDt), byId);
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }

    titleOf(h: Highlight): string {
        const starIdx = h.ids.indexOf(h.killerId);
        const theirs = h.events.filter((e) => e.killer === starIdx);
        if (h.kills <= 1 || theirs.length < 2) return "the best kill of the match";
        const secs = Math.max(1, Math.round((theirs[theirs.length - 1].frame - theirs[0].frame) * h.frameDt));
        return `${h.kills} kills in ${secs} second${secs === 1 ? "" : "s"}`;
    }

    /** The square of the map the replay shows: around everywhere the star went, with some room. */
    viewOf(h: Highlight) {
        const starIdx = h.ids.indexOf(h.killerId);
        let min = v2.create(Infinity, Infinity);
        let max = v2.create(-Infinity, -Infinity);
        for (const f of h.frames) {
            for (const e of f) {
                if (e.idx !== starIdx) continue;
                min = v2.minElems(min, v2.create(e.x, e.y));
                max = v2.maxElems(max, v2.create(e.x, e.y));
            }
        }
        for (const ev of h.events) {
            min = v2.minElems(min, v2.create(ev.x, ev.y));
            max = v2.maxElems(max, v2.create(ev.x, ev.y));
        }
        if (!Number.isFinite(min.x)) {
            min = v2.create(0, 0);
            max = v2.create(50, 50);
        }
        const center = v2.mul(v2.add(min, max), 0.5);
        const size = Math.max(max.x - min.x, max.y - min.y, 30) + 30;
        return { x: center.x - size / 2, y: center.y - size / 2, size };
    }

    /** The map under the replay (ground, buildings, trees, rocks), drawn once like the minimap draws it. */
    drawBackdrop(view: { x: number; y: number; size: number }, px: number) {
        const c = document.createElement("canvas");
        c.width = c.height = px;
        const ctx = c.getContext("2d")!;
        const map = this.map;
        const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
        ctx.fillStyle = map ? hex(map.getMapDef().biome.colors.grass) : "#80af49";
        ctx.fillRect(0, 0, px, px);
        if (!map) return c;
        const k = px / view.size;
        const sx = (x: number) => (x - view.x) * k;
        const sy = (y: number) => px - (y - view.y) * k;
        const pad = 30;
        const near = map.mapData.objects.filter((o) =>
            o.pos.x > view.x - pad && o.pos.x < view.x + view.size + pad && o.pos.y > view.y - pad
            && o.pos.y < view.y + view.size + pad
        );
        const renders = near.map((o) => map.getMinimapRender(o)).sort((a, b) => a.zIdx - b.zIdx);
        for (const r of renders) {
            for (const shape of r.shapes) {
                const col = collider.transform(shape.collider, r.obj.pos, math.oriToRad(r.obj.ori), r.obj.scale);
                const scale = shape.scale ?? 1;
                ctx.fillStyle = hex(shape.color);
                if (col.type === collider.Type.Circle) {
                    ctx.beginPath();
                    ctx.arc(sx(col.pos.x), sy(col.pos.y), Math.max(col.rad * scale * k, 1), 0, Math.PI * 2);
                    ctx.fill();
                } else if (col.type === collider.Type.Aabb) {
                    const half = v2.mul(v2.sub(col.max, col.min), 0.5 * scale);
                    const mid = v2.mul(v2.add(col.min, col.max), 0.5);
                    ctx.fillRect(sx(mid.x - half.x), sy(mid.y + half.y), half.x * 2 * k, half.y * 2 * k);
                }
            }
        }
        return c;
    }

    drawFrame(
        canvas: HTMLCanvasElement,
        h: Highlight,
        view: { x: number; y: number; size: number },
        time: number,
        byId: globalThis.Map<number, SummaryPlayer>,
    ) {
        const ctx = canvas.getContext("2d")!;
        const px = canvas.width;
        const k = px / view.size;
        const sx = (x: number) => (x - view.x) * k;
        const sy = (y: number) => px - (y - view.y) * k;
        this.backdrop ??= this.drawBackdrop(view, px);
        ctx.drawImage(this.backdrop, 0, 0);

        const faction = !!this.map?.getMapDef().gameMode.factionMode;
        const fi = Math.max(0, Math.floor(time / h.frameDt));
        const t = time / h.frameDt - fi;
        const cur = h.frames[fi] ?? [];
        const next = h.frames[fi + 1] ?? cur;
        const starIdx = h.ids.indexOf(h.killerId);

        // kills so far: a cross where each one fell
        for (const ev of h.events) {
            if (ev.frame > fi) continue;
            const age = (fi - ev.frame) * h.frameDt;
            ctx.strokeStyle = `rgba(230,40,40,${Math.max(0.35, 1 - age / 3)})`;
            ctx.lineWidth = 3;
            const x = sx(ev.x);
            const y = sy(ev.y);
            const r = 7;
            ctx.beginPath();
            ctx.moveTo(x - r, y - r);
            ctx.lineTo(x + r, y + r);
            ctx.moveTo(x + r, y - r);
            ctx.lineTo(x - r, y + r);
            ctx.stroke();
        }

        const rad = Math.max(1 * k, 5);
        for (const e of cur) {
            const n = next.find((o) => o.idx === e.idx) ?? e;
            const x = sx(math.lerp(t, e.x, n.x));
            const y = sy(math.lerp(t, e.y, n.y));
            const p = byId.get(h.ids[e.idx]);
            const color = p ? teamColor(p, faction) : "#ccc";
            // a shot: a short tracer the way they're facing
            if (e.fired) {
                ctx.strokeStyle = "rgba(255,230,120,0.9)";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + Math.cos(e.dir) * 14 * k, y - Math.sin(e.dir) * 14 * k);
                ctx.stroke();
            }
            // a melee swing: a short white arc in front
            if (e.swung) {
                ctx.strokeStyle = "rgba(255,255,255,0.9)";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(x, y, rad + 2.2 * k, -e.dir - 0.8, -e.dir + 0.8);
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            if (e.downed) {
                ctx.strokeStyle = color;
                ctx.lineWidth = 2;
                ctx.stroke();
            } else {
                ctx.fillStyle = color;
                ctx.fill();
                ctx.strokeStyle = "#000";
                ctx.lineWidth = 1;
                ctx.stroke();
            }
            if (e.idx === starIdx) {
                ctx.strokeStyle = "#ffd400";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(x, y, rad + 4, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (p && (e.idx === starIdx || p.id === this.localId || h.ids.length <= 8)) {
                ctx.font = e.idx === starIdx ? "bold 13px Arial" : "11px Arial";
                ctx.textAlign = "center";
                ctx.lineWidth = 3;
                ctx.strokeStyle = "rgba(0,0,0,0.8)";
                ctx.strokeText(p.name, x, y - rad - 7);
                ctx.fillStyle = e.idx === starIdx ? "#ffd400" : "#fff";
                ctx.fillText(p.name, x, y - rad - 7);
            }
        }

        // a little kill feed in the corner
        ctx.textAlign = "left";
        ctx.font = "bold 13px Arial";
        let line = 0;
        for (const ev of h.events) {
            if (ev.frame > fi || (fi - ev.frame) * h.frameDt > 4) continue;
            const killer = ev.killer >= 0 ? byId.get(h.ids[ev.killer])?.name ?? "?" : "";
            const victim = byId.get(h.ids[ev.victim])?.name ?? "?";
            const text = killer ? `${killer} killed ${victim}` : `${victim} died`;
            ctx.lineWidth = 3;
            ctx.strokeStyle = "rgba(0,0,0,0.85)";
            ctx.strokeText(text, 10, 22 + line * 18);
            ctx.fillStyle = "#fff";
            ctx.fillText(text, 10, 22 + line * 18);
            line++;
        }
        // progress bar
        const total = h.frames.length * h.frameDt;
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(0, px - 5, px, 5);
        ctx.fillStyle = "#ffd400";
        ctx.fillRect(0, px - 5, (px * time) / total, 5);
    }
}

export const matchSummaryUi = new MatchSummaryUi();
