import hjson from "hjson";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createDefaultConfig } from "./configDefaults.ts";
import type { ConfigType, PartialConfig } from "./configType.ts";
import { util } from "./shared/utils/util.ts";

export const configFileName = "survev-config.hjson";

export function getConfig(isProduction: boolean, dir: string) {
    const isDev = !isProduction;

    const config = createDefaultConfig(isProduction);

    const dirname = import.meta?.dirname || __dirname;

    const configPath = path.join(dirname, dir, configFileName);

    let localConfig: PartialConfig = {};

    if (fs.existsSync(configPath)) {
        console.log(`Sourcing config ${configPath}`);
        const configText = fs.readFileSync(configPath).toString();
        localConfig = hjson.parse(configText);
    } else {
        console.log("Config file doesn't exist... creating");
        localConfig = {
            // always specify default random keys..
            secrets: {
                SURVEV_API_KEY: randomBytes(64).toString("base64"),
                SURVEV_IP_SECRET: randomBytes(32).toString("base64"),
            },
        };

        fs.writeFileSync(
            configPath,
            hjson.stringify(localConfig, { bracesSameLine: true }),
        );
    }

    util.mergeDeep(config, localConfig);
    applyEnvOverrides(config);

    if (!config.oauthRedirectURI) {
        // apply this default after merging the local config
        // so if the local config changes the vite host and port it will still be right
        config.oauthRedirectURI = `http://${config.vite.host}:${config.vite.port}`;
    }
    const baseUrl = new URL(config.oauthRedirectURI);

    if (!config.gameServer.apiServerUrl) {
        // same as above, provide a more accurate default value if not set manually
        config.gameServer.apiServerUrl = `http://${config.apiServer.host}:${config.apiServer.port}`;
    }

    const googleLogin = !!(
        config.secrets.GOOGLE_CLIENT_ID && config.secrets.GOOGLE_SECRET_ID
    );
    const discordLogin = !!(
        config.secrets.DISCORD_CLIENT_ID && config.secrets.DISCORD_SECRET_ID
    );

    config.proxies[baseUrl.hostname] = {
        google: googleLogin,
        discord: discordLogin,
        mock: config.debug.allowMockAccount,
        ...config.proxies[baseUrl.hostname],
    };

    if (isDev) {
        config.regions.local ??= {
            https: false,
            address: `127.0.0.1:${config.gameServer.port}`,
            l10n: "index-local",
        };
    }

    return config;
}

/**
 * Lets hosts without a config file (e.g. Vercel, which only builds the static client)
 * configure the build through environment variables.
 *
 * - `SURVEV_CONFIG`: a JSON / HJSON object deep merged on top of the config.
 * - `SURVEV_API_URL`: public URL of the API server, e.g. `https://api.example.com`.
 *   Used for /api requests and the /team_v2 websocket on any domain the client is served from.
 * - `SURVEV_GAME_ADDRESS`: public game server address (host[:port], no protocol), e.g. `game.example.com`.
 *   Registered as a region named `SURVEV_GAME_REGION` (default "na").
 * - `SURVEV_GAME_HTTPS`: "false" to use ws:// instead of wss:// for the game server (default true).
 */
function applyEnvOverrides(config: ConfigType) {
    const env = process.env;

    if (env.SURVEV_CONFIG) {
        util.mergeDeep(config, hjson.parse(env.SURVEV_CONFIG));
    }

    if (env.SURVEV_API_URL) {
        config.proxies.default = {
            ...config.proxies.default,
            apiUrl: env.SURVEV_API_URL.trim().replace(/\/+$/, ""),
        };
    }

    if (env.SURVEV_GAME_ADDRESS) {
        const region = env.SURVEV_GAME_REGION || "na";
        config.regions[region] = {
            https: env.SURVEV_GAME_HTTPS !== "false",
            address: env.SURVEV_GAME_ADDRESS.trim().replace(/^\w+:\/\//, "").replace(/\/+$/, ""),
            l10n: env.SURVEV_GAME_L10N || "index-north-america",
        };
    }
}

export function saveConfig(dir: string, config: PartialConfig) {
    try {
        const dirname = import.meta?.dirname || __dirname;

        const configPath = path.join(dirname, dir, configFileName);

        const configText = fs.readFileSync(configPath).toString();
        const localConfig = hjson.parse(configText);

        const finalConfig = util.mergeDeep({}, localConfig, config);

        fs.writeFileSync(
            configPath,
            hjson.stringify(finalConfig, { bracesSameLine: true }),
        );
        console.log("Saved config file");
    } catch (err) {
        console.error("Failed saving config", err);
    }
}
