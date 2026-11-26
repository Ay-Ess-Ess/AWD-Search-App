# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Milepost backend API (Hono).
#
# Serves the same HTTP contract as the Next.js /api/* routes — /api/rpc,
# /api/session and the /api/united worker proxy — as a standalone service,
# straight from the TypeScript source via tsx (no build step, matching how the
# worker and the scripts run).
#
# Works on Fly.io (see fly.toml) and Railway (Dockerfile auto-detected). The
# worker is NOT built here: it needs a real desktop Chrome and stays on a home
# machine. See docs/going-live.md (Phases 3–6).
# ---------------------------------------------------------------------------
FROM node:22-slim

# No browser is needed in the API image (that is the worker's job); skip the
# ~150 MB Chromium download @playwright/test would otherwise pull in on install.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

WORKDIR /app

# Install dependencies first so this layer stays cached until the lockfile
# changes. --include=dev keeps tsx (a devDependency it runs on) regardless of
# NODE_ENV.
COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund

# The backend imports from src/ at runtime; tsx transpiles on the fly.
COPY tsconfig.json ./
COPY backend ./backend
COPY src ./src

# Fly/Railway inject PORT; 8080 matches backend/main.ts's default.
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# --conditions=react-server turns the `server-only` guard in src/server into a
# no-op outside Next; --import tsx runs the TypeScript directly under plain node.
CMD ["node", "--conditions=react-server", "--import", "tsx", "backend/main.ts"]
