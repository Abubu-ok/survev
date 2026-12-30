import { z } from "zod";
import type { MapDefKey } from "../defs/mapDefs.ts";
import type { TeamMode } from "../gameConfig.ts";

export const zFindGameBody = z.object({
    region: z.string(),
    zones: z.array(z.string()),
    version: z.number(),
    playerCount: z.number(),
    autoFill: z.boolean(),
    gameModeIdx: z.number(),
    turnstileToken: z.string().optional(),
    /** watch a match that's going on instead of playing (see the menu's Play / Spectate switch) */
    spectate: z.boolean().optional(),
});

export type FindGameBody = z.infer<typeof zFindGameBody>;

export interface FindGameMatchData {
    urls: string[];
    joinToken: string;
    /** the match's id: its replay can be fetched with it once it's over (see /api/replay) */
    gameId?: string;
}

export const loadoutSchema = z.object({
    outfit: z.string(),
    melee: z.string(),
    heal: z.string(),
    boost: z.string(),
    player_icon: z.string(),
    crosshair: z.object({
        type: z.string(),
        color: z.number(),
        size: z.string(),
        stroke: z.string(),
    }),
    emotes: z.array(z.string()).length(6),
});

export type FindGameError =
    | "banned"
    | "behind_proxy"
    | "find_game_failed"
    | "full"
    | "invalid_captcha"
    | "invalid_ip"
    | "invalid_protocol"
    | "invalid_region"
    | "join_game_failed"
    | "login_required"
    | "mode_disabled"
    | "nothing_to_spectate"
    | "rate_limited";

export type FindGamePrivateError =
    | "banned"
    | "find_game_failed"
    | "full"
    | "invalid_protocol"
    | "invalid_region"
    | "nothing_to_spectate";

export type GameWsDisconnectReason =
    | "behind_proxy"
    | "full"
    | "host_closed"
    | "invalid_packet"
    | "invalid_protocol"
    | "invalid_token"
    | "ip_banned"
    | "player_not_found"
    | "rate_limited"
    | "server_crashed"
    | "server_restart";

export type FindGameResponse =
    | {
        type: "success";
        res: FindGameMatchData;
    }
    | {
        type: "error";
        error: FindGameError;
    }
    | {
        type: "banned";
        reason: string;
        permanent: boolean;
        expiresIn: Date | string;
    };

export interface SiteInfoRes {
    country: string;
    gitRevision: string;
    captchaEnabled: boolean;
    modes: Array<{
        mapName: string;
        teamMode: TeamMode;
        enabled: boolean;
    }>;
    clientTheme: MapDefKey;
    pops: Record<
        string,
        {
            playerCount: number;
            l10n: string;
        }
    >;
    youtube: {
        name: string;
        link: string;
    };
    twitch: Array<{
        name: string;
        viewers: number;
        url: string;
        img: string;
    }>;
    forceLogin: Record<string, boolean>;
}

export interface ProxyDef {
    apiUrl?: string;
    google?: boolean;
    discord?: boolean;
    mock?: boolean;
    all?: boolean;
}
