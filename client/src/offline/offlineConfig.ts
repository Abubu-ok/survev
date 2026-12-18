// Browser replacement for server/src/config.ts, swapped in by the
// offline-server-shims vite plugin when bundling the offline game worker.
// The real one reads survev-config.hjson from disk which can't work in a browser.

import { createDefaultConfig } from "../../../configDefaults.ts";

export const serverConfigPath = "";

export const Config = createDefaultConfig(true);

Config.gameServer.thisRegion = "offline";
// a bit lower than the server default (100) to go easier on the player's CPU
Config.gameTps = 60;
Config.database.enabled = false;
Config.rateLimitsEnabled = false;
Config.captchaEnabled = false;
Config.cachingEnabled = false;
Config.debug.allowBots = true;
// bot matches run only in the player's browser, so they may use the editor (if the setting is on)
Config.debug.allowEditMsg = true;
Config.debug.allowMockAccount = false;
Config.logging = {
    logDate: false,
    infoLogs: false,
    debugLogs: false,
    warnLogs: true,
    errorLogs: true,
};
