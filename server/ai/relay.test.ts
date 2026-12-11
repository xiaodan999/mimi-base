import { describe, expect, test } from "bun:test";

import { createApp } from "../app";
import { createLogger } from "../http/logger";
import { AI_CHAT_COMPLETIONS_PATH, AI_HEALTH_PATH } from "../routes/ai";
import { apiRequest, authHeader, json } from "../test-helpers";
import type { ChatModelInfo } from "./models";
import type { AiRelayDeps } from "./relay";

const PB_BASE = "http://127.0.0.1:8090";
const UPSTREAM = "https://opencode.ai/zen/go/v1/chat/completions";

const MODELS: ChatModelInfo[] = [
    {
        id: "opencode/deepseek-v4.1-flash",
        provider: "opencode",
        label: "DeepSeek V4.1 Flash",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high", "max"],
        contextWindow: 1_000_000,
    },
    {
        id: "opencode/glm-5.3-flash",
        provider: "opencode",
        label: "GLM-5.3 Flash",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high", "max"],
        contextWindow: 1_000_000,
    },
];

type Call = { url: string; init?: RequestInit };

function harness(overrides: Partial<AiRelayDeps> = {}) {
    const calls: Call[] = [];
    let authCalls = 0;
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, init });
        if (url === `${PB_BASE}/api/collections/users/auth-refresh`) {
            authCalls += 1;
            return authHeader(init) === "good-token"
                ? json({ record: { id: "user-1" } })
                : json({ message: "invalid" }, 401);
        }
        return json({ choices: [{ message: { content: "ok" } }] });
    }) as typeof fetch;

    const app = createApp({
        pbBaseUrl: PB_BASE,
        ai: {
            pbBaseUrl: PB_BASE,
            apiKey: "server-key",
            defaultModel: "opencode/deepseek-v4.1-flash",
            chatModels: MODELS,
            provider: { id: "opencode", label: "OpenCode Go" },
            dailyLimit: 0,
            fetch: fetchImpl,
            ...overrides,
        },
    });
    return { app, calls, authCalls: () => authCalls };
}

function request(path: string, init: RequestInit = {}): Request {
    return new Request(`http://relay.test${path}`, init);
}

function chatRequest(
    options: {
        token?: string | null;
        headers?: Record<string, string>;
        body?: unknown;
    } = {},
): Request {
    return apiRequest(AI_CHAT_COMPLETIONS_PATH, {
        token: options.token === undefined ? "good-token" : options.token,
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
        },
        body: JSON.stringify(
            options.body ?? {
                messages: [{ role: "user", content: "你好" }],
                stream: true,
            },
        ),
    });
}

function upstreamCall(calls: Call[]): Call {
    const call = calls.find((item) => item.url === UPSTREAM);
    if (!call) throw new Error("upstream was not called");
    return call;
}

/** App whose upstream answers with `upstream()` and whose log lines are kept. */
function appWithUpstream(upstream: () => Response, lines: string[]) {
    const fetchImpl = (async (input: RequestInfo | URL) => {
        if (String(input).endsWith("/auth-refresh")) {
            return json({ record: { id: "user-1" } });
        }
        return upstream();
    }) as typeof fetch;
    return createApp({
        pbBaseUrl: PB_BASE,
        fetch: fetchImpl,
        ai: {
            pbBaseUrl: PB_BASE,
            apiKey: "server-key",
            defaultModel: "opencode/deepseek-v4.1-flash",
            chatModels: MODELS,
            provider: { id: "opencode", label: "OpenCode Go" },
            dailyLimit: 0,
            fetch: fetchImpl,
            logger: createLogger({
                level: "error",
                sink: (line) => lines.push(line),
            }),
        },
    });
}

describe("routing", () => {
    test("unknown non-API paths fall through to static", async () => {
        const { app } = harness();
        const res = await app.handle(
            new Request("http://relay.test/feedback", { method: "GET" }),
        );
        expect(res.status).toBe(404);
        expect(await res.json()).toMatchObject({
            error: { code: "not_found" },
        });
    });

    test("OPTIONS returns CORS preflight", async () => {
        const { app } = harness();
        const res = await app.handle(
            request(AI_CHAT_COMPLETIONS_PATH, { method: "OPTIONS" }),
        );
        expect(res.status).toBe(204);
        expect(res.headers.get("access-control-allow-origin")).toBe("*");
        expect(res.headers.get("access-control-allow-methods")).toContain(
            "POST",
        );
        expect(res.headers.get("access-control-expose-headers")).toBe(
            "X-AI-Model",
        );
    });

    test("health reports key/model without auth", async () => {
        const { app } = harness();
        const res = await app.handle(
            new Request(`http://relay.test${AI_HEALTH_PATH}`),
        );
        expect(res.status).toBe(200);
        // Runtime config can change under a running proxy; never cache it.
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({
            ok: true,
            keyConfigured: true,
            provider: "opencode",
            model: "opencode/deepseek-v4.1-flash",
        });
    });

    test("unknown /ai paths are 404 once authenticated", async () => {
        const { app } = harness();
        const res = await app.handle(
            request("/api/ai/nope", {
                headers: { Authorization: "good-token" },
            }),
        );
        expect(res.status).toBe(404);
    });

    test("the retired attachment route is a 404 and calls nothing upstream", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            apiRequest("/api/ai/files", {
                method: "POST",
                token: "good-token",
                body: "x",
            }),
        );
        expect(res.status).toBe(404);
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });
});

describe("auth", () => {
    test("missing token is 401 and never reaches upstream", async () => {
        const { app, calls } = harness();
        const res = await app.handle(chatRequest({ token: null }));
        expect(res.status).toBe(401);
        expect(calls).toHaveLength(0);
    });

    test("invalid token is 401", async () => {
        const { app, calls } = harness();
        const res = await app.handle(chatRequest({ token: "bad-token" }));
        expect(res.status).toBe(401);
        expect(calls).toHaveLength(1); // auth-refresh only
    });

    test("valid tokens are cached briefly", async () => {
        const { app, authCalls } = harness();
        expect((await app.handle(chatRequest())).status).toBe(200);
        expect((await app.handle(chatRequest())).status).toBe(200);
        expect(authCalls()).toBe(1);
    });
});

describe("request forwarding", () => {
    test("uses the server key and ignores a client-supplied key", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest({ headers: { "x-opencode-key": "sk-user" } }),
        );
        expect(res.status).toBe(200);
        const upstream = upstreamCall(calls);
        expect(authHeader(upstream.init)).toBe("Bearer server-key");
    });

    test("uses a custom API base when configured", async () => {
        const { app, calls } = harness({
            apiUrl: "http://127.0.0.1:4000/v1/",
        });
        expect((await app.handle(chatRequest())).status).toBe(200);
        expect(
            calls.some(
                (call) =>
                    call.url === "http://127.0.0.1:4000/v1/chat/completions",
            ),
        ).toBe(true);
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });

    test("blank API base keeps the OpenCode default", async () => {
        const { app, calls } = harness({ apiUrl: "  " });
        await app.handle(chatRequest());
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(true);
    });

    test("injects the default model when the request omits one", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest({
                body: {
                    max_tokens: 999_999,
                    messages: [{ role: "user", content: "hi" }],
                },
            }),
        );
        expect(res.status).toBe(200);
        const body = JSON.parse(
            String(upstreamCall(calls).init?.body),
        ) as Record<string, unknown>;
        // Direct providers only know their local ids (`deepseek-flash`);
        // the qualified id stays in the response for cache/usage keys.
        expect(body.model).toBe("deepseek-v4.1-flash");
        expect(body.max_tokens).toBe(8192);
        expect(res.headers.get("x-ai-model")).toBe(
            "opencode/deepseek-v4.1-flash",
        );
    });

    test("rejects an id outside the allowlist", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest({
                body: {
                    model: "gpt-4o",
                    messages: [{ role: "user", content: "hi" }],
                },
            }),
        );
        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({
            error: { code: "unknown_model" },
        });
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });

    test("uses an explicitly allowlisted model", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest({
                body: {
                    model: "opencode/glm-5.3-flash",
                    messages: [{ role: "user", content: "hi" }],
                },
            }),
        );
        expect(res.status).toBe(200);
        const body = JSON.parse(
            String(upstreamCall(calls).init?.body),
        ) as Record<string, unknown>;
        expect(body.model).toBe("glm-5.3-flash");
        expect(res.headers.get("x-ai-model")).toBe("opencode/glm-5.3-flash");
    });

    test("accepts a bare id from a bundle that predates qualification", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest({
                body: {
                    model: "glm-5.3-flash",
                    messages: [{ role: "user", content: "hi" }],
                },
            }),
        );
        expect(res.status).toBe(200);
        const body = JSON.parse(
            String(upstreamCall(calls).init?.body),
        ) as Record<string, unknown>;
        expect(body.model).toBe("glm-5.3-flash");
        expect(res.headers.get("x-ai-model")).toBe("opencode/glm-5.3-flash");
    });

    test("missing server key is 503", async () => {
        const { app, calls } = harness({ apiKey: "" });
        const res = await app.handle(chatRequest());
        expect(res.status).toBe(503);
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });

    test("oversized bodies are 413", async () => {
        const { app } = harness();
        const big = JSON.stringify({
            messages: [],
            padding: "x".repeat(16 * 1024 * 1024 + 1),
        });
        const res = await app.handle(
            request(AI_CHAT_COMPLETIONS_PATH, {
                method: "POST",
                headers: {
                    Authorization: "good-token",
                    "Content-Type": "application/json",
                },
                body: big,
            }),
        );
        expect(res.status).toBe(413);
        expect(await res.json()).toMatchObject({
            error: { code: "payload_too_large" },
        });
    });

    test("upstream errors are sanitized", async () => {
        const fetchImpl = (async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth-refresh")) {
                return json({ record: { id: "user-1" } });
            }
            return json({ error: { message: "secret upstream detail" } }, 500);
        }) as typeof fetch;
        const app = createApp({
            pbBaseUrl: PB_BASE,
            fetch: fetchImpl,
            ai: {
                pbBaseUrl: PB_BASE,
                apiKey: "server-key",
                defaultModel: "opencode/deepseek-v4.1-flash",
                dailyLimit: 0,
                fetch: fetchImpl,
            },
        });
        const res = await app.handle(chatRequest());
        expect(res.status).toBe(502);
        const text = await res.text();
        expect(text).not.toContain("secret upstream detail");
    });

    test("upstream 400 detail reaches the server log, not the client", async () => {
        const lines: string[] = [];
        const app = appWithUpstream(
            () => json({ error: { message: "Model Not Exist" } }, 400),
            lines,
        );
        const res = await app.handle(chatRequest());
        expect(res.status).toBe(400);
        expect(await res.text()).not.toContain("Model Not Exist");
        expect(lines.join("\n")).toContain("Model Not Exist");
    });

    test("upstream error detail is clipped and redacted", async () => {
        const lines: string[] = [];
        const message = `bad sk-secretvalue1234 Bearer abcdefghijklmnop ${"x".repeat(1000)}`;
        const app = appWithUpstream(
            () => json({ error: { message } }, 500),
            lines,
        );
        expect((await app.handle(chatRequest())).status).toBe(502);
        const logged = lines.join("\n");
        expect(logged).toContain("sk-[redacted]");
        expect(logged).toContain("Bearer [redacted]");
        expect(logged).not.toContain("sk-secretvalue1234");
        expect(logged).not.toContain("abcdefghijklmnop");
        expect(logged).not.toContain("x".repeat(400));
    });
});

describe("limits", () => {
    test("daily limit returns 429", async () => {
        const { app } = harness({ dailyLimit: 1 });
        expect((await app.handle(chatRequest())).status).toBe(200);
        const res = await app.handle(chatRequest());
        expect(res.status).toBe(429);
        expect(await res.json()).toMatchObject({
            error: { message: expect.stringContaining("次数用完") },
        });
    });

    test("minute limit resets after the window", async () => {
        let time = 1_000_000;
        const { app } = harness({ now: () => time });
        for (let i = 0; i < 20; i++) {
            expect((await app.handle(chatRequest())).status).toBe(200);
        }
        expect((await app.handle(chatRequest())).status).toBe(429);
        time += 60_001;
        expect((await app.handle(chatRequest())).status).toBe(200);
    });
});

describe("streaming", () => {
    test("passes SSE chunks through without buffering", async () => {
        const encoder = new TextEncoder();
        let emitSecond: (() => void) | null = null;
        let secondSent = false;

        const fetchImpl = (async (input: RequestInfo | URL) => {
            if (String(input).endsWith("/auth-refresh")) {
                return json({ record: { id: "user-1" } });
            }
            return new Response(
                new ReadableStream<Uint8Array>({
                    start(controller) {
                        controller.enqueue(encoder.encode("data: one\n\n"));
                        emitSecond = () => {
                            secondSent = true;
                            controller.enqueue(encoder.encode("data: two\n\n"));
                            controller.enqueue(
                                encoder.encode("data: [DONE]\n\n"),
                            );
                            controller.close();
                        };
                    },
                }),
                {
                    headers: { "content-type": "text/event-stream" },
                },
            );
        }) as typeof fetch;

        const app = createApp({
            pbBaseUrl: PB_BASE,
            fetch: fetchImpl,
            ai: {
                pbBaseUrl: PB_BASE,
                apiKey: "server-key",
                defaultModel: "opencode/deepseek-v4.1-flash",
                dailyLimit: 0,
                fetch: fetchImpl,
            },
        });

        const res = await app.handle(chatRequest());
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("text/event-stream");
        expect(res.headers.get("x-accel-buffering")).toBe("no");
        expect(res.headers.get("x-ai-model")).toBe(
            "opencode/deepseek-v4.1-flash",
        );

        const reader = res.body!.getReader();
        const first = await reader.read();
        expect(new TextDecoder().decode(first.value)).toBe("data: one\n\n");
        expect(secondSent).toBe(false);

        emitSecond!();
        let rest = "";
        for (;;) {
            const chunk = await reader.read();
            if (chunk.done) break;
            rest += new TextDecoder().decode(chunk.value);
        }
        expect(rest).toContain("data: two");
        expect(rest).toContain("[DONE]");
    });
});
