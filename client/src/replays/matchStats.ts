import { TeamMode } from "../../../shared/gameConfig.ts";
import type { SummaryPlayer } from "../../../shared/net/matchSummaryMsg.ts";

/**
 * A match's stats: everyone's kills, damage, time alive and how they went out, as a table, a pop-up, and files to
 * download (CSV for spreadsheets, JSON for anything else).
 */

/** what's known of a match, wherever it came from (a replay kept here, or the server) */
export interface MatchInfo {
    gameId: string;
    mapName: string;
    teamMode: number;
    /** ms since 1970 */
    startedAt: number;
    /** seconds */
    duration: number;
    winningTeamId: number;
    board: SummaryPlayer[];
    /** who you were in it (0: nobody) */
    youId?: number;
    offline?: boolean;
}

const CSS = `
#ms-stats{position:fixed;inset:0;z-index:2600;background:rgba(0,0,0,.72);display:flex;align-items:center;
justify-content:center;font-family:Arial,sans-serif;color:#eee}
#ms-stats .box{width:min(1100px,97vw);max-height:92vh;display:flex;flex-direction:column;background:#15181d;
border:1px solid #2c323b;border-radius:8px;overflow:hidden}
#ms-stats .head{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid #262b33}
#ms-stats .head h3{margin:0;flex:1;font-size:18px}
#ms-stats .sum{padding:8px 16px;font-size:13px;opacity:.8;border-bottom:1px solid #262b33}
#ms-stats .scroll{overflow:auto;padding:0 8px 10px}
#ms-stats table{border-collapse:collapse;width:100%;font-size:13px}
#ms-stats th{position:sticky;top:0;background:#1d2128;text-align:left;padding:7px 8px;cursor:pointer;
white-space:nowrap;font-weight:normal;opacity:.85}
#ms-stats th.on{color:#ffd400;opacity:1}
#ms-stats td{padding:5px 8px;border-bottom:1px solid #20242b;white-space:nowrap}
#ms-stats td.n{text-align:right;font-variant-numeric:tabular-nums}
#ms-stats tr.you td{background:#2b2a17}
#ms-stats tr.won td:first-child{color:#ffd400}
#ms-stats .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
#ms-stats .b{padding:5px 10px;background:#2c323b;border-radius:4px;cursor:pointer;font-size:13px;white-space:nowrap}
#ms-stats .b:hover{background:#3a4150}
`;

const TEAM_COLORS = ["#4aa3ff", "#ff6b5b", "#5fd35f", "#ffcc33", "#c77dff", "#33d6c9", "#ff8fd0", "#b0b0b0"];

function esc(s: string) {
    return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function clock(s: number) {
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

export function modeLabel(teamMode: number, mapName: string) {
    const team = teamMode === TeamMode.Squad ? "Squad" : teamMode === TeamMode.Duo ? "Duo" : "Solo";
    const map = mapName === "main" ? "" : ` · ${mapName.replace(/_/g, " ")}`;
    return `${team}${map}`;
}

function weapon(type: string) {
    return type ? type.replace(/_/g, " ") : "";
}

/** everyone in finishing order: the winners, then whoever was still alive, then the last to go out first */
export function placings(info: MatchInfo): Array<SummaryPlayer & { place: number }> {
    const won = (p: SummaryPlayer) => !!info.winningTeamId && p.teamId === info.winningTeamId;
    return [...info.board]
        .sort((a, b) =>
            Number(won(b)) - Number(won(a))
            || Number(a.dead) - Number(b.dead)
            || b.timeAlive - a.timeAlive
            || b.kills - a.kills
        )
        .map((p, i) => ({ ...p, place: i + 1 }));
}

function fate(p: SummaryPlayer, info: MatchInfo, names: Map<number, string>) {
    if (info.winningTeamId && p.teamId === info.winningTeamId) return "🏆 Won";
    if (!p.dead) return "Alive at the end";
    const by = p.killedBy && p.killedBy !== p.id ? names.get(p.killedBy) : undefined;
    if (!by) return p.killedWith ? `Died (${weapon(p.killedWith)})` : "Died";
    return `Killed by ${by}${p.killedWith ? ` (${weapon(p.killedWith)})` : ""}`;
}

function accuracy(p: SummaryPlayer) {
    return p.shots ? Math.round((100 * Math.min(p.hits, p.shots)) / p.shots) : -1;
}

type Col = {
    key: string;
    label: string;
    num?: boolean;
    get: (p: SummaryPlayer & { place: number }) => number | string;
};

function columns(info: MatchInfo, names: Map<number, string>): Col[] {
    return [
        { key: "place", label: "#", num: true, get: (p) => p.place },
        { key: "name", label: "Player", get: (p) => p.name },
        { key: "kills", label: "Kills", num: true, get: (p) => p.kills },
        { key: "damage", label: "Damage", num: true, get: (p) => Math.round(p.damage) },
        { key: "taken", label: "Taken", num: true, get: (p) => Math.round(p.damageTaken) },
        { key: "alive", label: "Survived", num: true, get: (p) => p.timeAlive },
        { key: "acc", label: "Accuracy", num: true, get: (p) => accuracy(p) },
        { key: "shots", label: "Shots", num: true, get: (p) => p.shots },
        { key: "long", label: "Longest kill", num: true, get: (p) => p.longestKill },
        { key: "top", label: "Best weapon", get: (p) => weapon(p.topWeapon) },
        { key: "fate", label: "Result", get: (p) => fate(p, info, names) },
    ];
}

function cell(c: Col, p: SummaryPlayer & { place: number }) {
    const v = c.get(p);
    if (c.key === "alive") return clock(v as number);
    if (c.key === "acc") return (v as number) < 0 ? "-" : `${v}%`;
    if (c.key === "long") return v ? `${v} m` : "-";
    return String(v);
}

/** the stats table (sortable by clicking a heading, see showMatchStats) */
export function statsTableHtml(info: MatchInfo, sortKey = "place", desc = false) {
    const names = new Map(info.board.map((b) => [b.id, b.name]));
    const cols = columns(info, names);
    const teams = [...new Set(info.board.map((b) => b.teamId))];
    const showTeam = info.teamMode !== TeamMode.Solo || teams.length <= 8;
    const col = cols.find((c) => c.key === sortKey) ?? cols[0];
    const rows = placings(info).sort((a, b) => {
        const x = col.get(a);
        const y = col.get(b);
        const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return desc ? -d : d;
    });
    const head = cols
        .map((c) => `<th data-sort="${c.key}" class="${c.key === col.key ? "on" : ""}">${c.label}</th>`)
        .join("");
    const body = rows
        .map((p) => {
            const won = !!info.winningTeamId && p.teamId === info.winningTeamId;
            const cls = [p.id === info.youId ? "you" : "", won ? "won" : ""].join(" ");
            const tds = cols.map((c) => {
                let v = esc(cell(c, p));
                if (c.key === "name") {
                    const color = TEAM_COLORS[teams.indexOf(p.teamId) % TEAM_COLORS.length];
                    const dot = showTeam ? `<span class="dot" style="background:${color}"></span>` : "";
                    v = `${dot}${v}${p.id === info.youId ? " (you)" : ""}`;
                }
                return `<td class="${c.num ? "n" : ""}">${v}</td>`;
            });
            return `<tr class="${cls}">${tds.join("")}</tr>`;
        })
        .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function csvField(v: string | number | boolean) {
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, "\"\"")}"` : s;
}

/** one row per player per match, for a spreadsheet */
export function statsCsv(matches: MatchInfo[]) {
    const head = [
        "date",
        "match",
        "mode",
        "map",
        "match length (s)",
        "place",
        "player",
        "you",
        "team",
        "won",
        "kills",
        "damage",
        "damage taken",
        "time alive (s)",
        "died",
        "killed by",
        "killed with",
        "best weapon",
        "longest kill (m)",
        "shots",
        "hits",
        "accuracy (%)",
        "vs bots",
    ];
    const lines = [head.join(",")];
    for (const m of matches) {
        const names = new Map(m.board.map((b) => [b.id, b.name]));
        const mode = m.teamMode === TeamMode.Squad ? "squad" : m.teamMode === TeamMode.Duo ? "duo" : "solo";
        for (const p of placings(m)) {
            const acc = accuracy(p);
            lines.push(
                [
                    new Date(m.startedAt).toISOString(),
                    m.gameId,
                    mode,
                    m.mapName,
                    Math.round(m.duration),
                    p.place,
                    p.name,
                    p.id === m.youId ? "yes" : "",
                    p.teamId,
                    m.winningTeamId && p.teamId === m.winningTeamId ? "yes" : "",
                    p.kills,
                    Math.round(p.damage),
                    Math.round(p.damageTaken),
                    Math.round(p.timeAlive),
                    p.dead ? "yes" : "",
                    p.killedBy && p.killedBy !== p.id ? (names.get(p.killedBy) ?? "") : "",
                    p.killedWith,
                    p.topWeapon,
                    p.longestKill,
                    p.shots,
                    Math.min(p.hits, p.shots),
                    acc < 0 ? "" : acc,
                    m.offline ? "yes" : "",
                ].map(csvField).join(","),
            );
        }
    }
    return `${lines.join("\r\n")}\r\n`;
}

/** the matches as JSON, everyone's stats included */
export function statsJson(matches: MatchInfo[]) {
    return JSON.stringify(
        matches.map((m) => ({
            ...m,
            startedAt: new Date(m.startedAt).toISOString(),
            board: placings(m),
        })),
        null,
        2,
    );
}

export function downloadFile(name: string, data: BlobPart, type = "application/octet-stream") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/** a file name for a match's things: survev-squad-2026-12-30-14-05 */
export function fileStem(m: { teamMode: number; mapName: string; startedAt: number }) {
    const date = new Date(m.startedAt);
    const pad = (n: number) => String(n).padStart(2, "0");
    const when = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}-${
        pad(date.getMinutes())
    }`;
    const mode = m.teamMode === TeamMode.Squad ? "squad" : m.teamMode === TeamMode.Duo ? "duo" : "solo";
    const map = m.mapName === "main" ? "" : `-${m.mapName.replace(/[^\w-]/g, "")}`;
    return `survev-${mode}${map}-${when}`;
}

/** closes the stats pop-up if it's open (true if it was) */
export function closeMatchStats() {
    const el = document.getElementById("ms-stats");
    el?.remove();
    return !!el;
}

/**
 * The stats pop-up, over everything (the Replays page and the replay viewer too). Extra buttons go in its head:
 * Watch, Download the replay, and so on.
 */
export function showMatchStats(info: MatchInfo, extra: Array<{ label: string; title?: string; run: () => void }> = []) {
    closeMatchStats();
    if (!document.getElementById("ms-stats-css")) {
        const style = document.createElement("style");
        style.id = "ms-stats-css";
        style.textContent = CSS;
        document.head.appendChild(style);
    }
    const root = document.createElement("div");
    root.id = "ms-stats";
    const you = info.board.find((b) => b.id === info.youId);
    const youPlace = you ? placings(info).find((p) => p.id === you.id)?.place : undefined;
    const totalKills = info.board.reduce((n, b) => n + b.kills, 0);
    const summary = [
        new Date(info.startedAt).toLocaleString(),
        `${clock(info.duration)} long`,
        `${info.board.length} players`,
        `${totalKills} kills`,
        info.offline ? "vs bots" : "",
        you ? `you: #${youPlace} with ${you.kills} kill${you.kills === 1 ? "" : "s"}` : "",
    ].filter(Boolean);
    let sortKey = "place";
    let desc = false;
    const paint = () => {
        root.innerHTML = `<div class="box">
            <div class="head"><h3>📊 ${esc(modeLabel(info.teamMode, info.mapName))}</h3>
                ${
            extra.map((x, i) => `<span class="b" data-x="${i}" title="${esc(x.title ?? "")}">${x.label}</span>`)
                .join("")
        }
                <span class="b" data-dl="csv" title="For a spreadsheet">⬇ CSV</span>
                <span class="b" data-dl="json">⬇ JSON</span>
                <span class="b" data-close="1">✕</span></div>
            <div class="sum">${esc(summary.join(" · "))}</div>
            <div class="scroll">${statsTableHtml(info, sortKey, desc)}</div></div>`;
    };
    root.addEventListener("click", (e) => {
        const el = e.target as HTMLElement;
        if (el === root || el.closest("[data-close]")) {
            root.remove();
            return;
        }
        const th = el.closest<HTMLElement>("[data-sort]");
        if (th) {
            const key = th.dataset.sort!;
            // (numbers: biggest first, then the other way round)
            desc = key === sortKey ? !desc : key !== "place" && key !== "name" && key !== "fate";
            sortKey = key;
            paint();
            return;
        }
        const dl = el.closest<HTMLElement>("[data-dl]")?.dataset.dl;
        if (dl === "csv") downloadFile(`${fileStem(info)}-stats.csv`, statsCsv([info]), "text/csv");
        if (dl === "json") downloadFile(`${fileStem(info)}-stats.json`, statsJson([info]), "application/json");
        const x = el.closest<HTMLElement>("[data-x]")?.dataset.x;
        if (x !== undefined) extra[Number(x)]?.run();
    });
    const onKey = (e: KeyboardEvent) => {
        if (!root.isConnected) {
            window.removeEventListener("keydown", onKey, true);
            return;
        }
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        root.remove();
        window.removeEventListener("keydown", onKey, true);
    };
    window.addEventListener("keydown", onKey, true);
    paint();
    document.body.appendChild(root);
}
