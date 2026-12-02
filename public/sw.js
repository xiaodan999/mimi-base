// The build (vite.config.ts:mimi-sw-version) replaces this line with a
// VERSION derived from package.json + the commit sha, so every deploy ships a
// byte-different worker and the app notices the update. A page that already
// runs the deployed build hands the worker control without prompting; only a
// stale page asks for a refresh. This value is only a dev fallback; sw.js is
// registered in production builds only.
const VERSION = "v0.0.1-dev";
const CACHE_NAME = `mimi-base-${VERSION}`;

// Web Share Target handoff (`public/manifest.json` → `share_target`). Kept out
// of CACHE_NAME on purpose: a worker update must not drop an image the user
// just shared. The page-side mirror is
// `app/routes/_protected/_main/jizhang/-shared-receipt.ts`.
const SHARE_CACHE = "mimi-share";
const SHARE_PREFIX = "/__mimi-share/";
const SHARE_TTL_MS = 60 * 60 * 1000;

console.log(VERSION);

// Shown when a navigation fails and neither the request nor the app shell is
// cached. Kept inline so it works even if no static asset was ever fetched.
const OFFLINE_HTML = `<!doctype html>
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>离线 · 秘密基地</title>
<style>
    :root { color-scheme: light dark; }
    body {
        margin: 0; min-height: 100vh; display: grid; place-items: center;
        background: #fbfaf6; color: #17352c;
        font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    main { max-width: 20rem; padding: 2rem; text-align: center; }
    .badge {
        display: inline-grid; place-items: center; width: 4rem; height: 4rem;
        border-radius: 999px; background: rgba(28, 105, 80, 0.1); color: #2b6b54;
    }
    h1 { font-size: 1.25rem; margin: 1rem 0 0.5rem; }
    p { font-size: 0.875rem; line-height: 1.7; color: #5b6b64; margin: 0; }
    button {
        margin-top: 1.5rem; border: 0; border-radius: 999px;
        padding: 0.75rem 1.5rem; background: #2b6b54; color: #fbfaf6;
        font-size: 0.875rem; font-weight: 600; font-family: inherit;
    }
    @media (prefers-color-scheme: dark) {
        body { background: #0e1512; color: #f3efe3; }
        .badge { background: rgba(111, 195, 162, 0.14); color: #6fc3a2; }
        p { color: #9fb0a8; }
        button { background: #6fc3a2; color: #0e1512; }
    }
</style>
</head>
<body>
<main>
    <div class="badge">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M2 2l20 20"></path>
            <path d="M8.5 16.5a5 5 0 0 1 7 0"></path>
            <path d="M5 12.5a10 10 0 0 1 14 0"></path>
            <path d="M1.5 8.5a15 15 0 0 1 21 0"></path>
        </svg>
    </div>
    <h1>当前没有网络</h1>
    <p>秘密基地暂时连不上服务器。已缓存的页面还能打开，网络恢复后点下面按钮继续。</p>
    <button onclick="location.reload()">重新连接</button>
</main>
</body>
</html>`;

self.addEventListener("install", (event) => {
    // A flaky connection must not block the worker update: the shell is
    // refreshed on the next successful navigation anyway.
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            try {
                const response = await fetch("/", { cache: "reload" });
                if (!response.ok) return;
                const html = await response.clone().text();
                await cache.put("/", response);

                // The worker installs after the first page load, so these
                // hashed assets are already in the HTTP cache. Precache them
                // now so the next visit works even if the network stalls.
                const assets = new Set(
                    [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
                        (match) => match[1],
                    ),
                );
                await Promise.allSettled(
                    [...assets].map(async (url) => {
                        const asset = await fetch(url);
                        if (asset.ok) await cache.put(url, asset);
                    }),
                );
            } catch {
                // Offline install: keep whatever the previous worker cached.
            }
        }),
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        (async () => {
            const names = await caches.keys();
            const cache = await caches.open(CACHE_NAME);
            for (const name of names) {
                if (!name.startsWith("mimi-base-") || name === CACHE_NAME) {
                    continue;
                }
                const old = await caches.open(name);
                // Migrate instead of wiping: a new worker on a slow link
                // should not re-download every hashed chunk.
                for (const request of await old.keys()) {
                    if (await cache.match(request)) continue;
                    const response = await old.match(request);
                    if (response) {
                        await cache.put(request, response).catch(() => {});
                    }
                }
                await caches.delete(name);
            }
            // Migration is conservative (a slow link should not re-download
            // everything), so drop what the new shell can never ask for.
            await pruneShellCache(cache);
            // Unclaimed share stashes expire; do not delete the whole cache,
            // an update can land while the user is signing in between the
            // share redirect and the page reading it.
            if (await caches.has(SHARE_CACHE)) {
                await pruneShares(await caches.open(SHARE_CACHE));
            }
            await self.clients.claim();
        })(),
    );
});

/**
 * Drop entries the current build cannot use: hashed chunks from an older
 * build, and per-route copies of the app shell (every navigation falls back
 * to "/"). Without this the cache kept one copy of every chunk and every
 * visited route, per deploy, forever.
 */
async function pruneShellCache(cache) {
    const shell = await cache.match("/");
    // Offline install: keep whatever the previous worker cached.
    if (!shell) return;
    let html = "";
    try {
        html = await shell.clone().text();
    } catch {
        return;
    }
    const live = new Set(
        [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
            (match) => match[1],
        ),
    );
    // Unexpected shell shape: keeping stale files is safer than deleting the
    // one the app still needs.
    if (live.size === 0) return;

    for (const request of await cache.keys()) {
        const url = new URL(request.url);
        if (url.origin !== self.location.origin) continue;
        if (url.pathname.startsWith("/assets/")) {
            if (!live.has(url.pathname)) {
                await cache.delete(request).catch(() => {});
            }
            continue;
        }
        if (url.pathname === "/") continue;
        const response = await cache.match(request);
        const type = response?.headers.get("content-type") ?? "";
        if (type.includes("text/html")) {
            await cache.delete(request).catch(() => {});
        }
    }
}

// A new worker waits until the page asks it to take over, so an open tab is
// never handed new code without a chance to reload.
self.addEventListener("message", (event) => {
    const data = event.data;
    if (data?.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") {
        // The OS share sheet hands an image over as a POST navigation to
        // /share; the SPA router only understands GET. Take the body here,
        // stash the file, and continue with a 303 → GET navigation.
        if (request.method === "POST") {
            const shared = new URL(request.url);
            if (
                shared.origin === self.location.origin &&
                shared.pathname === "/share"
            ) {
                event.respondWith(receiveShare(request));
            }
        }
        return;
    }
    if (request.headers.has("range")) return;

    const url = new URL(request.url);
    // let cross-origin requests (PocketBase API, CDN assets, ...) go straight to the network
    if (url.origin !== self.location.origin) return;

    // PocketBase is same-origin when it serves this app itself, so its /db
    // mount must stay untouched here: auth headers, the realtime stream and
    // protected /db/api/files URLs must never be cached or replayed. The
    // dashboard (/db/_/) gets the same treatment. /api is the streaming AI
    // relay plus the feedback and future backend endpoints; a cached
    // health/model GET would be wrong, so bypass it too.
    if (
        url.pathname.startsWith("/db") ||
        url.pathname.startsWith("/api") ||
        url.pathname.startsWith("/_")
    )
        return;

    // The build stamp is how the About page notices a deploy; serving it from
    // CacheStorage would keep comparing against the old one until the worker
    // itself updates.
    if (url.pathname === "/version.json") return;

    if (request.mode === "navigate") {
        event.respondWith(networkFirst(event, request, "/"));
        return;
    }

    // the manifest must always come fresh from the network, otherwise shortcut/icon
    // updates in it would never reach installed apps
    if (url.pathname === "/manifest.json") {
        event.respondWith(networkFirst(event, request));
        return;
    }

    event.respondWith(staleWhileRevalidate(event, request));
});

/**
 * Web Share Target receiver: stash the first shared image and 303 to the
 * ledger with the stash id. A text-only share keeps the old `/share` → chat
 * flow. `Response.redirect` is required here: answering the POST with a page
 * would break refresh and the SPA router, which only handles GET.
 */
async function receiveShare(request) {
    let form = null;
    try {
        form = await request.formData();
    } catch {
        // No body, or a browser that cannot parse it: fall through to text.
    }

    const params = new URLSearchParams();
    for (const field of ["title", "text", "url"]) {
        const value = form?.get(field);
        if (typeof value === "string" && value.trim() !== "") {
            params.set(field, value.trim().slice(0, 500));
        }
    }

    const shared = form?.getAll("media") ?? [];
    const image = shared.find(
        (value) =>
            value instanceof File &&
            value.size > 0 &&
            value.type.startsWith("image/"),
    );

    if (!image) {
        // Text-only share: the existing /share page turns it into a chat draft.
        return redirect303(`/share${params.size > 0 ? `?${params}` : ""}`);
    }

    const cache = await caches.open(SHARE_CACHE);
    await pruneShares(cache);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await cache.put(
        new Request(`${SHARE_PREFIX}${id}`),
        new Response(image, {
            headers: { "Content-Type": image.type || "image/jpeg" },
        }),
    );
    // Image shares are image-only: the ledger does not consume the share
    // sheet's title/text (the vision model reads the screenshot itself).
    return redirect303(`/jizhang?share=${encodeURIComponent(id)}`);
}

function redirect303(path) {
    return Response.redirect(new URL(path, self.location.origin).href, 303);
}

/** Drop stashes older than SHARE_TTL_MS; they were never claimed by a page. */
async function pruneShares(cache) {
    const cutoff = Date.now() - SHARE_TTL_MS;
    for (const request of await cache.keys()) {
        const id = new URL(request.url).pathname.slice(SHARE_PREFIX.length);
        const created = Number.parseInt(id, 10);
        if (!Number.isFinite(created) || created < cutoff) {
            await cache.delete(request).catch(() => {});
        }
    }
}

// A stalled cross-border navigation must not keep the cached shell hidden.
const NAV_TIMEOUT_MS = 3000;

async function networkFirst(event, request, fallbackUrl) {
    const cache = await caches.open(CACHE_NAME);
    const cached =
        (await cache.match(request)) ??
        (fallbackUrl ? await cache.match(fallbackUrl) : undefined);
    const network = fetch(request).then(async (response) => {
        if (response.ok) {
            // Every navigation answers with the same app shell. Store one copy
            // under "/" instead of one per visited route.
            const key = request.mode === "navigate" ? "/" : request;
            await cache.put(key, response.clone()).catch(() => {});
        }
        return response;
    });

    if (!cached) {
        try {
            return await network;
        } catch {
            return offlineResponse();
        }
    }

    // Keep the update alive even when we answer from the cache.
    event.waitUntil(network.catch(() => undefined));

    const timeout = new Promise((resolve) =>
        setTimeout(resolve, NAV_TIMEOUT_MS),
    );
    const fresh = await Promise.race([network.catch(() => undefined), timeout]);
    return fresh ?? cached;
}

function offlineResponse() {
    return new Response(OFFLINE_HTML, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
    });
}

async function staleWhileRevalidate(event, request) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    const networkUpdate = fetch(request)
        .then(async (response) => {
            if (response.ok) {
                await cache.put(request, response.clone()).catch(() => {});
            }
            return response;
        })
        .catch(() => undefined);
    // Keep the worker alive until the background update is stored.
    event.waitUntil(networkUpdate);
    return cached ?? (await networkUpdate) ?? Response.error();
}

self.addEventListener("notificationclick", (event) => {
    console.log("On notification click:", event.notification.tag);
    event.notification.close();

    event.waitUntil(
        clients
            .matchAll({
                type: "window",
            })
            .then((clientList) => {
                // if the user already opens a tab that matches the `data.pathname`, focus on that tab.
                // else open a new tab.
                for (const client of clientList) {
                    const pathname = new URL(client.url).pathname;
                    if (
                        pathname === event.notification.data?.pathname &&
                        "focus" in client
                    )
                        return client.focus();
                }
                if (clients.openWindow)
                    return clients.openWindow(
                        event.notification.data?.pathname ?? "/",
                    );
            }),
    );
});

// No `push` handler on purpose: the app never subscribes to Web Push
// (`PushManager`/`applicationServerKey` appear nowhere in the codebase). AI
// notifications are local `Notification` calls from `app/ai/notify.ts`, so a
// push listener here was dead code that also lacked `event.waitUntil`.
