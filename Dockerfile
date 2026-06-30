# syntax=docker/dockerfile:1

# ── Frontend build ─────────────────────────────────────────────
FROM node:20-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── Backend runtime ────────────────────────────────────────────
FROM node:20-bookworm-slim AS app
WORKDIR /app/backend

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates curl netcat-openbsd \
    poppler-utils \
    libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev \
  && rm -rf /var/lib/apt/lists/*

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

COPY backend/ ./
COPY data/warehouse/init /app/data/warehouse/init
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist

COPY docker/entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh && chmod +x /entrypoint.sh

ENV NODE_ENV=production \
    SERVE_CLIENT=1 \
    CLIENT_DIST=/app/frontend/dist \
    HOST=0.0.0.0 \
    PORT=3002

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3002/api/health || exit 1

ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "src/server.js"]
