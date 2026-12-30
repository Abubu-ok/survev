#!/bin/sh
# Container entrypoint: writes the survev config, starts nginx, the API server and the game server.
set -e
cd /app

: "${PORT:=10000}"
PUBLIC_HOST="${PUBLIC_HOST:-${RENDER_EXTERNAL_HOSTNAME:-${RAILWAY_PUBLIC_DOMAIN:-${KOYEB_PUBLIC_DOMAIN:-localhost:$PORT}}}}"
REGION="${SURVEV_GAME_REGION:-na}"
REGION_L10N="${SURVEV_GAME_L10N:-index-north-america}"
PUBLIC_HTTPS="${PUBLIC_HTTPS:-true}"
MAX_GAMES="${MAX_GAMES:-4}"

echo "Public host: $PUBLIC_HOST (https: $PUBLIC_HTTPS), region: $REGION"

# Secrets must be identical for the API and game server, so create them once before either starts.
if [ ! -f survev-config.hjson ]; then
    node -e '
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const cfg = {
    secrets: {
        SURVEV_API_KEY: process.env.SURVEV_API_KEY || randomBytes(64).toString("base64"),
        SURVEV_IP_SECRET: process.env.SURVEV_IP_SECRET || randomBytes(32).toString("base64"),
    },
};
fs.writeFileSync("survev-config.hjson", JSON.stringify(cfg, null, 2));
'
fi

# Settings for the single-container deployment, applied on top of survev-config.hjson (see config.ts).
# Set DATABASE_URL (postgresql://user:password@host:port/name, as Neon, Supabase or Render give it), or
# DATABASE_HOST/USER/PASSWORD/NAME/PORT, to enable accounts, saved match stats & replays with PostgreSQL.
SURVEV_CONFIG=$(node -e '
const e = process.env;
const num = (v) => (v ? Number(v) : undefined);
const cfg = {
    // GAME_TPS: server ticks per second (default 100). BOT_FILL_MAX / BOT_FILL_MAX_FACTION: most bots per game
    gameTps: num(e.GAME_TPS),
    botFillMax: num(e.BOT_FILL_MAX),
    botFillMaxFaction: num(e.BOT_FILL_MAX_FACTION),
    apiServer: { host: "127.0.0.1", port: 8000, proxyIPHeader: "X-Real-IP" },
    gameServer: {
        host: "127.0.0.1",
        port: 8001,
        proxyIPHeader: "X-Real-IP",
        apiServerUrl: "http://127.0.0.1:8000",
        thisRegion: process.argv[1],
        firstGamePort: 9000,
        maxGames: Number(process.argv[5]),
        routeGamesByPath: true,
    },
    regions: {
        [process.argv[1]]: {
            https: process.argv[4] !== "false",
            address: process.argv[3],
            privateAddress: "127.0.0.1:8001",
            l10n: process.argv[2],
        },
    },
    database: { enabled: !!e.DATABASE_HOST, host: e.DATABASE_HOST, user: e.DATABASE_USER, password: e.DATABASE_PASSWORD, database: e.DATABASE_NAME, port: Number(e.DATABASE_PORT || 5432), ssl: e.DATABASE_SSL === "true" },
};
if (e.DATABASE_URL) {
    const u = new URL(e.DATABASE_URL);
    const mode = u.searchParams.get("sslmode");
    // (an internal host name, like Render's own "dpg-..." ones, has no dot and needs no TLS)
    const ssl = mode ? mode !== "disable" : e.DATABASE_SSL ? e.DATABASE_SSL === "true" : u.hostname.includes(".");
    cfg.database = {
        enabled: true,
        host: u.hostname,
        user: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password),
        database: decodeURIComponent(u.pathname.slice(1)) || "postgres",
        port: Number(u.port || 5432),
        ssl,
    };
} else if (!e.DATABASE_HOST) cfg.database = { enabled: false };
console.log(JSON.stringify(cfg));
' "$REGION" "$REGION_L10N" "$PUBLIC_HOST" "$PUBLIC_HTTPS" "$MAX_GAMES")
export SURVEV_CONFIG

# SURVEV_API_URL / SURVEV_GAME_ADDRESS are client build settings; don't let them leak into the server config.
unset SURVEV_API_URL SURVEV_GAME_ADDRESS

envsubst '${PORT}' < docker/nginx.conf.template > /etc/nginx/conf.d/survev.conf
nginx -t
nginx

cd server
node --enable-source-maps dist/index.js &
API_PID=$!
node --enable-source-maps dist/gameServer.js &
GAME_PID=$!

# If either server dies, stop the container so the platform restarts it.
while kill -0 "$API_PID" 2>/dev/null && kill -0 "$GAME_PID" 2>/dev/null; do
    sleep 5
done
echo "A server process exited, shutting down"
kill "$API_PID" "$GAME_PID" 2>/dev/null || true
nginx -s quit || true
exit 1
