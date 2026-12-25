# syntax=docker/dockerfile:1
#
# mimi-base-app: Bun API (AOT) + built SPA + QuickJS sandbox.
# Built by .github/workflows/images.yml and pushed to Tencent Cloud Container
# Registry (Hong Kong).

# --- SPA ---------------------------------------------------------------
FROM oven/bun:1.5.0 AS spa
WORKDIR /src
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ARG GITHUB_SHA=
ENV VITE_POCKETBASE_URL=same-origin
ENV GITHUB_SHA=$GITHUB_SHA
RUN bun run build

# --- API (Bun AOT) -----------------------------------------------------
FROM oven/bun:1.5.0 AS api
WORKDIR /src
COPY package.json bun.lock tsconfig.json ./
COPY server/package.json server/bun.lock ./server/
# Server devDependencies are only @types/bun, which `bun compile` needs for
# type checking; no root packages are required for the API alone.
RUN cd server && bun install --frozen-lockfile
COPY server ./server
COPY lib ./lib
# QuickJS loads its Emscripten wasm from a path next to its bundled JS; the
# AOT executable cannot read it from $bunfs, so compile:server embeds it with
# --asset at the same relative path.
RUN bun run compile:server

# --- runtime -----------------------------------------------------------
# The AOT executable embeds Bun, so no Bun runtime is needed. Keep the Debian
# release aligned with oven/bun:1.5.0 (trixie) for the same glibc.
FROM debian:trixie-slim
# ffmpeg backs /api/video/compress; curl is the healthcheck. PDF rendering
# happens in the browser, so the runtime no longer needs fontconfig/canvas.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ffmpeg ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN useradd --system --create-home --shell /usr/sbin/nologin bun
COPY --from=api /src/build-aot/server ./server
COPY --from=spa /src/build ./build

ENV PB_URL=http://mimi-pb:8090 \
    PORT=9001 \
    STATIC_DIR=/app/build \
    TMPDIR=/tmp

USER bun
EXPOSE 9001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:9001/api/health || exit 1

CMD ["/app/server"]
