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

    test("ships only the real providers", () => {
        expect(PROVIDERS.map((provider) => provider.id)).toEqual([
            "opencode",
            "deepseek",
        ]);
        expect(findProvider("emulate")).toBeUndefined();
    });

    test("emulate is available only when dev is allowed", () => {
        expect(findProvider("emulate", true)?.baseUrl).toBe(
            "http://127.0.0.1:4000/v1",
        );
        const policy = resolveAiPolicy({
            provider: "emulate",
            includeDev: true,
        });
        expect(policy.provider.id).toBe("emulate");
        expect(policy.defaultModel).toBe("emulate/deepseek-v4.1-flash");
        expect(policy.models).toHaveLength(3);
        expect(policy.warnings).toEqual([]);
    });

    test("emulate outside dev warns with the MIMI_DEV hint", () => {
        const policy = resolveAiPolicy({ provider: "emulate" });
        expect(policy.provider.id).toBe("opencode");
        expect(policy.warnings[0]).toContain("MIMI_DEV=1");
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
        // The provider table stays the picker, whatever the default is.
        expect(local.models.map((model) => model.id)).toEqual([
            "opencode/deepseek-v4.1-flash",
            "opencode/glm-5.3-flash",
            "opencode/mimo-v2.6-flash",
        ]);
        const qualified = resolveAiPolicy({
            provider: "opencode",
            defaultModel: "opencode/mimo-v2.6-flash",
        });
        expect(qualified.defaultModel).toBe("opencode/mimo-v2.6-flash");
    });

    test("a foreign provider default warns and falls back to the first model", () => {
        const policy = resolveAiPolicy({
            provider: "opencode",
            defaultModel: "deepseek/deepseek-flash",
        });
        expect(policy.warnings).toHaveLength(1);
        expect(policy.warnings[0]).toContain("deepseek/deepseek-flash");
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
        // deepseek-flash is not an OpenCode model either: first model wins.
        expect(policy.defaultModel).toBe("opencode/deepseek-v4.1-flash");
        expect(policy.warnings.join("\n")).toContain("AI_DEFAULT_MODEL");
    });

    test("an unknown AI_DEFAULT_MODEL warns and falls back to the first model", () => {
        const policy = resolveAiPolicy({
            provider: "deepseek",
            defaultModel: "deepseek-v4.1-flash",
        });
        expect(policy.defaultModel).toBe("deepseek/deepseek-flash");
        expect(policy.warnings.join("\n")).toContain("AI_DEFAULT_MODEL");
        expect(policy.warnings.join("\n")).toContain("deepseek-v4.1-flash");
        expect(policy.models.map((model) => model.id)).toEqual([
            "deepseek/deepseek-flash",
            "deepseek/deepseek-v4-pro",
        ]);
    });

    test("an id outside the table never becomes a model", () => {
        const policy = resolveAiPolicy({
            provider: "deepseek",
            defaultModel: "custom-model",
        });
        expect(policy.defaultModel).toBe("deepseek/deepseek-flash");
        expect(policy.warnings.join("\n")).toContain("custom-model");
        expect(policy.models.map((model) => model.id)).toEqual([
            "deepseek/deepseek-flash",
            "deepseek/deepseek-v4-pro",
        ]);
    });
});
