import type { SummaryPlayer } from "../../../shared/net/matchSummaryMsg.ts";
import { api } from "../api.ts";

/**
 * An account made in the game (a name and a password; see the server's AccountRouter). The server's session token is
 * kept here and sent as "Authorization: Bearer": the site and the server are on different domains, where browsers
 * don't send cookies. Logged in, the matches you play are tied to your account, so their replays can be found from
 * any device.
 */

const TOKEN_KEY = "survev-account-token";
const NAME_KEY = "survev-account-name";

export interface AccountReplayInfo {
    gameId: string;
    mapName: string;
    teamMode: number;
    duration: number;
    createdAt: number;
    winningTeamId: number;
    /** everyone in it, with their stats */
    players: SummaryPlayer[];
    /** the replay file's size: 0 when the server doesn't keep it any more (the stats it still does) */
    size: number;
    /** how you did, and who you were (the account's matches) */
    rank?: number;
    kills?: number;
    playerId?: number;
}

type Listener = () => void;
const listeners = new Set<Listener>();

function store(key: string, value: string | null) {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {
        // (storage off: logged in until the page closes)
    }
}

function read(key: string) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    let res: Response;
    try {
        res = await fetch(api.resolveUrl(path), {
            ...init,
            headers: { "Content-Type": "application/json", ...gameAccount.headers(), ...init.headers },
        });
    } catch {
        throw new Error("Couldn't reach the server. It may be waking up: try again in a minute.");
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && gameAccount.token && path !== "/api/account/login") gameAccount.forget();
    if (!res.ok) {
        const err = (data as { error?: string }).error;
        throw new Error(
            err === "Database is disabled"
                ? "Accounts aren't switched on for this server yet (it needs a database)."
                : err === "rate_limited"
                ? "Too many tries: wait a minute."
                : err === "Invalid params"
                ? "Names are 3-16 letters, numbers, spaces, _ . or -, and passwords at least 6 characters."
                : err || `Something went wrong (${res.status})`,
        );
    }
    return data as T;
}

export const gameAccount = {
    get token() {
        return read(TOKEN_KEY);
    },

    get username() {
        return read(NAME_KEY) ?? "";
    },

    get loggedIn() {
        return !!this.token;
    },

    /** for requests that should know who's asking */
    headers(): Record<string, string> {
        const token = this.token;
        return token ? { Authorization: `Bearer ${token}` } : {};
    },

    onChange(fn: Listener) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    },

    changed() {
        for (const fn of listeners) fn();
    },

    set(token: string, username: string) {
        store(TOKEN_KEY, token);
        store(NAME_KEY, username);
        this.changed();
    },

    forget() {
        store(TOKEN_KEY, null);
        store(NAME_KEY, null);
        this.changed();
    },

    async register(username: string, password: string) {
        const res = await call<{ token: string; username: string }>("/api/account/register", {
            method: "POST",
            body: JSON.stringify({ username: username.trim(), password }),
        });
        this.set(res.token, res.username);
    },

    async login(username: string, password: string) {
        const res = await call<{ token: string; username: string }>("/api/account/login", {
            method: "POST",
            body: JSON.stringify({ username: username.trim(), password }),
        });
        this.set(res.token, res.username);
    },

    async logout() {
        try {
            await call("/api/account/logout", { method: "POST" });
        } finally {
            this.forget();
        }
    },

    /** checks the saved login still works (it's forgotten if not) */
    async check() {
        if (!this.token) return;
        try {
            const me = await call<{ username: string }>("/api/account/me");
            if (me.username !== this.username) this.set(this.token!, me.username);
        } catch {
            // (forgotten above if the server said no; kept if it couldn't be reached)
        }
    },

    /** the replays of matches played while logged in, that the server still has */
    async replays(): Promise<AccountReplayInfo[]> {
        return (await call<{ replays: AccountReplayInfo[] }>("/api/account/replays")).replays;
    },

    /** the newest replays the server has, anyone's */
    async recent(): Promise<AccountReplayInfo[]> {
        return (await call<{ replays: AccountReplayInfo[] }>("/api/replay/recent?limit=50")).replays;
    },
};
