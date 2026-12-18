# All-in-one survev backend: API server + game server + nginx on a single public port.
# Designed for hosts that expose one port (Render, Koyeb, Railway, ...).
# The client is hosted separately (e.g. on Vercel), see HOSTING.md.

# Debian 13 (trixie): uWebSockets.js needs glibc >= 2.38, bookworm only has 2.36
FROM node:22-trixie-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends nginx gettext-base ca-certificates git \
    && rm -rf /var/lib/apt/lists/* \
    && rm -f /etc/nginx/sites-enabled/default

WORKDIR /app

ENV PNPM_VERSION=12.23.0
RUN npm i -g pnpm@${PNPM_VERSION}

COPY . .

RUN pnpm install --frozen-lockfile --filter survev --filter "@survev/server..." \
    && cd server && pnpm build

ENV NODE_ENV=production
ENV PORT=10000
EXPOSE 10000

CMD ["sh", "docker/start.sh"]
