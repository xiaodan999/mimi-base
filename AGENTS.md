# AGENTS.md

Router for coding agents. Every rule below names the file, helper or test that
owns it; the linked docs hold only context that cannot be executed. Do not add
markdown: `scripts/agent-docs.test.ts` pins the allowlist and this file's size.
Plans, archives, screenshots and per-change changelogs are rejected — GitHub
issues and git history are the archive.

## Read next

- [README.md](README.md) — first run, dev accounts, ports, commands.
- [CONTRIBUTING.md](CONTRIBUTING.md) — worktrees, rebase/ff landing, commits,
  parallel sessions.
- [docker/README.md](docker/README.md) — host runbook: Caddy, Watchtower,
  backups, rollback.
- [SECURITY.md](SECURITY.md) — private vulnerability reporting.

## Layout

- `app/` — React app. `app/routes/` is file-based; a `-dir/` under it is
  route-private UI, not a route. A domain owns its data, mutations and prompts
  in `app/<domain>/`; shared code is `components/`, `lib/`, `hooks/`.
- `server/` — Elysia API (`app.ts` factory, `main.ts` entry). `pocketbase/` —
  migrations and JSVM hooks. `scripts/` — dev/build/check entrypoints.
- `lib/contracts/` is runtime-neutral and must not import React or `app/`.
- New page: `app/routes/_protected/_main/<name>/index.tsx` with
  `createFileRoute("/_protected/_main/<name>/")`, then add it to
  `components/NavButtons`. Let the Vite plugin regenerate `routeTree.gen.ts`.

## Verify

`bun run typecheck`, `bun test`, `bun lint`, `bun fmt --check`,
`bun run build` (bundle budget), `bun run compile:server` (server AOT),
`bun run test:pb` (real PocketBase hooks).
Production layout: `bun run preview`; sign in at `/home?dev=test` and assert the
URL left `/login`. Never lower `scripts/bundle-budget.json`, the coverage floor,
or a policy test to make a change pass. A fix that touches PB hooks or counters
extends `pocketbase/pb_hooks/post_counters.test.js` and `app/feed/like.test.ts`.

## Hard contracts (each is tested)

- **API lifecycle.** `server/app.ts`: `onRequest` authenticates
  `/api/ai|feedback|video` before `onParse` reads a body; `onError` emits
  `{ error: { message, code, requestId } }`. A new authenticated route goes
  under those prefixes or extends `requiresAuth`. Tests:
  `server/app.test.ts`, `server/auth-prefixes.test.ts`.
- **PocketBase hook chain.** Every `onRecord*` handler calls `e.next()` on every
  branch, including early returns, or the request answers 200 with an empty
  body and later hooks never run. Test:
  `pocketbase/pb_hooks/post_counters.test.js`.
- **One data client.** Import the singleton `pb` from `lib/pb.ts`; build
  filters with `pb.filter("field = {:value}", params)` and `pbDate`; file URLs
  only through `getFileUrl` / `getUserAvatarUrl` / `getUserRing` (tokenless URLs
  404). Contract test: `scripts/code-contracts.test.ts`.
- **Feed counters.** `like_count` / `comment_count` are owned by
  `pocketbase/pb_hooks/post_counters.pb.js`. Patch cached pages with
  `app/feed/realtime.ts`; never invalidate `qk.posts.all` from a like/comment
  path. Contract test: `scripts/code-contracts.test.ts`.
- **Auth UI.** `lib/auth-store.ts` owns the snapshot; screens use
  `useCurrentUser()`. Login targets go through `lib/redirect.ts`; never
  hand-build a login URL or import `queryClient` from `app/main`.
- **Overlays.** `components/ui` `Dialog` / `Sheet` / `Drawer` already call
  `useBackDismiss`; use `ConfirmDialog`, not `window.confirm`. A hand-rolled
  full-screen surface must call `useBackDismiss` itself.
- **Post media.** One ordered set: `images` + `videos`, combined ≤ 9;
  `media_order` indexes the final arrays and `media_meta` reserves the box.
  Use `resolveMediaOrder` and `lib/postMedia.ts`. Tests: `lib/postMedia.test.ts`
  and `app/feed/`.
- **AI.** One endpoint, `POST /api/ai/chat/completions`; the site owns the key,
  there is no BYOK. `app/ai` may not import feature TS (the only exception is
  `app/study/ai-tokens.css`); prompts live in the owning domain. Long calls use
  `AiTasksProvider` and `app/ai/use-ai-feature.ts`.
- **Chat.** Run state lives in `app/chat/run-store.ts`, not `useChatSession`.
  The sandbox is server-side QuickJS in `server/ai/sandbox/` with only the
  `sandbox.*` bridge; do not add host globals.
- **Schema.** Add a migration under `pocketbase/pb_migrations/`; never edit an
  applied one. Migrations stay additive (two releases for a remove/rename).
  `pocketbase/pb_hooks/ownership.pb.js` restores owner fields on update.
  The shared couple feed/ledger is deliberate (two accounts, no owner scoping
  beyond the collections listed in the migration rules); do not add a third
  scope or a friends system.
- **Generated/config.** Never hand-edit `app/routeTree.gen.ts` or `bun.lock`.
  No `tailwind.config.*` (v4 is CSS-first in `globals.css`) and no second
  linter or formatter.
- **Builds.** Output is `build/`. Vercel and Docker build separately;
  `VITE_POCKETBASE_URL` is the only origin switch. `DEV_BUILD` is true only for
  `bun run preview`; never set it for a deploy. The app image runs a standalone
  Bun AOT executable (`compile:server`); keep QuickJS's wasm `--asset`ed.
- **UI.** `components/ui/` is a fork — see `components.json` and
  `scripts/code-contracts.test.ts`. Start pages at `components/PageHeader`,
  empty lists at `components/EmptyState`, media grids at
  `components/MediaGrid`; style with Tailwind semantic tokens and `cn()`.
