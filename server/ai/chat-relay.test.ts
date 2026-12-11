import { describe, expect, test } from "bun:test";

import { createApp } from "../app";
import { AI_CHAT_COMPLETIONS_PATH, AI_MODELS_PATH } from "../routes/ai";
import { apiRequest, authHeader, json } from "../test-helpers";
import type { ChatModelInfo } from "./models";
import type { AiRelayDeps } from "./relay";

const PB_BASE = "http://127.0.0.1:8090";
const UPSTREAM = "https://opencode.ai/zen/go/v1/chat/completions";

const MODELS: ChatModelInfo[] = [
    {
        id: "test/vision-model",
        provider: "test",
        label: "Vision",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high"],
        contextWindow: 200_000,
    },
    {
        id: "test/text-model",
        provider: "test",
        label: "Text",
        vision: false,
        tools: false,
        reasoning: false,
        thinkingLevels: [],
        contextWindow: 0,
    },
];

type Call = { url: string; init?: RequestInit };

function harness(overrides: Partial<AiRelayDeps> = {}) {
    const calls: Call[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, init });
        if (url === `${PB_BASE}/api/collections/users/auth-refresh`) {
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
            defaultModel: "test/text-model",
            chatModels: MODELS,
            provider: { id: "test", label: "Test Provider" },
            dailyLimit: 0,
            fetch: fetchImpl,
            ...overrides,
        },
    });
    return { app, calls };
}

function request(path: string, init: RequestInit = {}): Request {
    return new Request(`http://relay.test${path}`, init);
}

function chatRequest(
    path: string,
    body: unknown,
    token: string | null = "good-token",
): Request {
    return apiRequest(path, {
        token,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
}

function upstreamBody(calls: Call[]): Record<string, unknown> {
    const call = calls.find((item) => item.url === UPSTREAM);
    if (!call) throw new Error("upstream was not called");
    return JSON.parse(String(call.init?.body)) as Record<string, unknown>;
}

describe("chat model allowlist", () => {
    test("GET /api/ai/models requires auth and returns the allowlist", async () => {
        const { app } = harness();
        const unauthorized = await app.handle(request(AI_MODELS_PATH));
        expect(unauthorized.status).toBe(401);
        expect(unauthorized.headers.get("cache-control")).toBe("no-store");

        const res = await app.handle(
            request(AI_MODELS_PATH, {
                headers: { Authorization: "good-token" },
            }),
        );
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({
            models: MODELS,
            defaultModel: "test/text-model",
            keyConfigured: true,
        });
    });

    test("chat honours an allowlisted model", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/vision-model",
                messages: [{ role: "user", content: "hi" }],
                stream: true,
            }),
        );
        expect(res.status).toBe(200);
        // Upstreams take the local id; the client keeps the qualified one.
        expect(upstreamBody(calls).model).toBe("vision-model");
        expect(res.headers.get("x-ai-model")).toBe("test/vision-model");
    });

    test("chat falls back to the default when model is omitted", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                messages: [{ role: "user", content: "hi" }],
            }),
        );
        expect(res.status).toBe(200);
        expect(upstreamBody(calls).model).toBe("text-model");
        expect(res.headers.get("x-ai-model")).toBe("test/text-model");
    });

    test("chat rejects an unknown model id without calling upstream", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "gpt-unlisted",
                messages: [{ role: "user", content: "hi" }],
            }),
        );
        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({
            error: { message: expect.stringContaining("不支持的模型") },
        });
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });

    test("text-only models get tools stripped", async () => {
        const { app, calls } = harness();
        await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/text-model",
                messages: [{ role: "user", content: "hi" }],
                tools: [{ type: "function", function: { name: "x" } }],
                tool_choice: "auto",
            }),
        );
        const body = upstreamBody(calls);
        expect(body.tools).toBeUndefined();
        expect(body.tool_choice).toBeUndefined();
    });

    test("tool-enabled models keep tools", async () => {
        const { app, calls } = harness();
        await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/vision-model",
                messages: [{ role: "user", content: "hi" }],
                tools: [{ type: "function", function: { name: "x" } }],
            }),
        );
        expect(Array.isArray(upstreamBody(calls).tools)).toBe(true);
    });

    test("vision capability is enforced server-side", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/text-model",
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: "what is this?" },
                            {
                                type: "image_url",
                                image_url: { url: "data:image/jpeg;base64,AA" },
                            },
                        ],
                    },
                ],
            }),
        );
        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({
            error: { message: expect.stringContaining("不支持图片") },
        });
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });

    test("vision model accepts image parts", async () => {
        const { app } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/vision-model",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "image_url",
                                image_url: { url: "data:image/jpeg;base64,AA" },
                            },
                        ],
                    },
                ],
            }),
        );
        expect(res.status).toBe(200);
    });

    test("passes a supported thinking level through", async () => {
        const { app, calls } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/vision-model",
                messages: [{ role: "user", content: "hi" }],
                reasoning_effort: "high",
            }),
        );
        expect(res.status).toBe(200);
        expect(upstreamBody(calls).reasoning_effort).toBe("high");
    });

    test("rejects a thinking level the model does not support", async () => {
        const { app, calls } = harness();
        for (const effort of ["max", "ultra"]) {
            const res = await app.handle(
                chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                    model: "test/vision-model",
                    messages: [{ role: "user", content: "hi" }],
                    reasoning_effort: effort,
                }),
            );
            expect(res.status).toBe(400);
            expect(await res.json()).toMatchObject({
                error: { message: expect.stringContaining("思考强度") },
            });
        }
        expect(calls.some((call) => call.url === UPSTREAM)).toBe(false);
    });

    test("rejects any thinking level for a model without effort control", async () => {
        const { app } = harness();
        const res = await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/text-model",
                messages: [{ role: "user", content: "hi" }],
                reasoning_effort: "low",
            }),
        );
        expect(res.status).toBe(400);
    });

    test("omits reasoning_effort when the conversation uses the default", async () => {
        const { app, calls } = harness();
        await app.handle(
            chatRequest(AI_CHAT_COMPLETIONS_PATH, {
                model: "test/vision-model",
                messages: [{ role: "user", content: "hi" }],
                reasoning_effort: "",
            }),
        );
        expect(upstreamBody(calls).reasoning_effort).toBeUndefined();
    });

    test("always includes the default model in the list", async () => {
        const { app } = harness({ defaultModel: "test/extra-model" });
        const res = await app.handle(
            request(AI_MODELS_PATH, {
                headers: { Authorization: "good-token" },
            }),
        );
        expect(res.status).toBe(200);
        const body = (await res.json()) as {
            models: ChatModelInfo[];
            defaultModel: string;
        };
        expect(body.defaultModel).toBe("test/extra-model");
        expect(body.models.map((model) => model.id)).toEqual([
            "test/vision-model",
            "test/text-model",
            "test/extra-model",
        ]);
        expect(
            body.models.find((model) => model.id === "test/extra-model"),
        ).toMatchObject({
            provider: "test",
            vision: false,
            tools: true,
            thinkingLevels: [],
        });
    });
});
