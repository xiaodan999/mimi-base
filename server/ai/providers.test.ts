import { describe, expect, test } from "bun:test";

import { MAX_MODEL_ID_CHARS } from "./models";
import {
    DEFAULT_PROVIDER_ID,
    findProvider,
    PROVIDERS,
    resolveAiPolicy,
} from "./providers";

describe("provider tables", () => {
    test("ids are env-safe and qualified ids fit PocketBase's 64 chars", () => {
        for (const provider of PROVIDERS) {
            expect(provider.id).toMatch(/^[a-z0-9][a-z0-9-]{0,15}$/);
            for (const model of provider.models) {
                const id = `${provider.id}/${model.id}`;
                expect(id.length).toBeLessThanOrEqual(MAX_MODEL_ID_CHARS);
            }
        }
    });

    test("finds a provider case-insensitively", () => {
        expect(findProvider(" DeepSeek ")?.id).toBe("deepseek");
        expect(findProvider("nope")).toBeUndefined();
    });
});

describe("resolveAiPolicy", () => {
    test("defaults to opencode and its whole catalog", () => {
        const policy = resolveAiPolicy();
        expect(policy.provider.id).toBe(DEFAULT_PROVIDER_ID);
        expect(policy.models.map((model) => model.id)).toEqual([
            "opencode/deepseek-v4.1-flash",
            "opencode/glm-5.3-flash",
            "opencode/mimo-v2.6-flash",
        ]);
        expect(
            policy.models.every((model) => model.provider === "opencode"),
        ).toBe(true);
        expect(policy.defaultModel).toBe("opencode/deepseek-v4.1-flash");
        expect(policy.warnings).toEqual([]);
    });

    test("uses the provider's first model when AI_DEFAULT_MODEL is empty", () => {
        const policy = resolveAiPolicy({ provider: "deepseek" });
        expect(policy.models.map((model) => model.id)).toEqual([
            "deepseek/deepseek-flash",
            "deepseek/deepseek-v4-pro",
        ]);
        expect(policy.defaultModel).toBe("deepseek/deepseek-flash");
    });

    test("accepts a local or qualified AI_DEFAULT_MODEL", () => {
        const local = resolveAiPolicy({
            provider: "opencode",
            defaultModel: "glm-5.3-flash",
        });
        expect(local.defaultModel).toBe("opencode/glm-5.3-flash");
        const qualified = resolveAiPolicy({
            provider: "opencode",
            defaultModel: "opencode/mimo-v2.6-flash",
        });
        expect(qualified.defaultModel).toBe("opencode/mimo-v2.6-flash");
    });

    test("AI_CHAT_MODELS narrows the list and appends the default", () => {
        const policy = resolveAiPolicy({
            provider: "opencode",
            defaultModel: "mimo-v2.6-flash",
            chatModels: "glm-5.3-flash",
        });
        expect(policy.models.map((model) => model.id)).toEqual([
            "opencode/glm-5.3-flash",
            "opencode/mimo-v2.6-flash",
        ]);
        expect(policy.defaultModel).toBe("opencode/mimo-v2.6-flash");
    });

    test("foreign provider entries warn and are ignored", () => {
        const policy = resolveAiPolicy({
            provider: "opencode",
            defaultModel: "deepseek/deepseek-flash",
            chatModels: "deepseek/deepseek-v4-pro",
        });
        expect(policy.warnings).toHaveLength(2);
        // An entirely foreign allowlist falls back to the catalog.
        expect(policy.models.map((model) => model.id)).toEqual([
            "opencode/deepseek-v4.1-flash",
            "opencode/glm-5.3-flash",
            "opencode/mimo-v2.6-flash",
        ]);
        expect(policy.defaultModel).toBe("opencode/deepseek-v4.1-flash");
    });

    test("unknown AI_PROVIDER warns and falls back to opencode", () => {
        const policy = resolveAiPolicy({
            provider: "typo",
            defaultModel: "deepseek-flash",
        });
        expect(policy.provider.id).toBe("opencode");
        expect(policy.warnings[0]).toContain("typo");
        expect(policy.defaultModel).toBe("opencode/deepseek-flash");
        expect(
            policy.models.find(
                (model) => model.id === "opencode/deepseek-flash",
            ),
        ).toMatchObject({ provider: "opencode", vision: false });
    });

    test("warns when AI_DEFAULT_MODEL belongs to the previous provider", () => {
        // The classic switch mistake: AI_PROVIDER=deepseek but the OpenCode id
        // is left in AI_DEFAULT_MODEL. It stays the default, with a boot warning.
        const policy = resolveAiPolicy({
            provider: "deepseek",
            defaultModel: "deepseek-v4.1-flash",
        });
        expect(policy.defaultModel).toBe("deepseek/deepseek-v4.1-flash");
        expect(policy.warnings.join("\n")).toContain("AI_DEFAULT_MODEL");
        expect(policy.warnings.join("\n")).toContain("deepseek-v4.1-flash");
    });

    test("unknown local ids stay usable with conservative flags", () => {
        const policy = resolveAiPolicy({
            provider: "deepseek",
            defaultModel: "custom-model",
        });
        expect(policy.defaultModel).toBe("deepseek/custom-model");
        expect(policy.warnings.join("\n")).toContain("custom-model");
        expect(policy.models[policy.models.length - 1]).toMatchObject({
            id: "deepseek/custom-model",
            provider: "deepseek",
            label: "custom-model",
            vision: false,
            tools: true,
            thinkingLevels: [],
        });
    });
});
