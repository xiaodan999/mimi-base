import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { setAiRelayBaseUrlProvider } from "./endpoint";
import {
    getAiModel,
    rememberAiModel,
    resetAiModel,
    resolveAiModel,
} from "./model";
import { setAiAuthTokenProvider } from "./pb-token";

let store: Map<string, string>;
let calls: { url: string; init?: RequestInit }[] = [];
let handler: (url: string, init?: RequestInit) => Response;
const realFetch = globalThis.fetch;

beforeEach(() => {
    store = new Map<string, string>();
    (globalThis as unknown as { window: unknown }).window = globalThis;
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, String(value)),
        removeItem: (key: string) => store.delete(key),
        clear: () => store.clear(),
        key: (index: number) => [...store.keys()][index] ?? null,
        get length() {
            return store.size;
        },
    };
    resetAiModel();
    calls = [];
    setAiRelayBaseUrlProvider(() => "https://mimi.example.com/api/ai/");
    setAiAuthTokenProvider(() => "pb-token");
    handler = () =>
        new Response(
            JSON.stringify({
                models: [
                    { id: "deepseek/deepseek-flash" },
                    { id: "deepseek/deepseek-v4-pro" },
                ],
                defaultModel: "deepseek/deepseek-flash",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
        );
    globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
        calls.push({ url: String(url), init });
        return handler(String(url), init);
    }) as unknown as typeof fetch;
});

afterEach(() => {
    globalThis.fetch = realFetch;
});

describe("resolveAiModel", () => {
    test("从 /models 取默认模型并持久化", async () => {
        expect(await resolveAiModel()).toBe("deepseek/deepseek-flash");
        expect(getAiModel()).toBe("deepseek/deepseek-flash");
        expect(store.get("mimi:ai-model:v1")).toBe("deepseek/deepseek-flash");
        expect(calls[0]?.url).toBe("https://mimi.example.com/api/ai/models");
        expect(new Headers(calls[0]?.init?.headers).get("authorization")).toBe(
            "pb-token",
        );
    });

    test("成功解析后只请求一次", async () => {
        await resolveAiModel();
        await resolveAiModel();
        expect(calls).toHaveLength(1);
    });

    test("失败时保留上次已知的模型，下次还能重试", async () => {
        rememberAiModel("deepseek/deepseek-v4-pro");
        handler = () => new Response("nope", { status: 500 });
        expect(await resolveAiModel()).toBe("deepseek/deepseek-v4-pro");
        expect(calls).toHaveLength(1);
        // 失败不缓存：下一次会重新请求。
        expect(await resolveAiModel()).toBe("deepseek/deepseek-v4-pro");
        expect(calls).toHaveLength(2);
    });

    test("defaultModel 不在列表里时不采用", async () => {
        handler = () =>
            new Response(
                JSON.stringify({
                    models: [{ id: "deepseek/deepseek-v4-pro" }],
                    defaultModel: "ghost-model",
                }),
                { status: 200 },
            );
        expect(await resolveAiModel()).toBe("");
        expect(getAiModel()).toBe("");
    });

    test("resetAiModel 清掉内存和本地值", async () => {
        rememberAiModel("deepseek/deepseek-flash");
        resetAiModel();
        expect(getAiModel()).toBe("");
        expect(store.has("mimi:ai-model:v1")).toBe(false);
    });
});
