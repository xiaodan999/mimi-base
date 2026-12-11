import { describe, expect, test } from "bun:test";

import {
    type ChatModelInfo,
    conservativeModelInfo,
    findChatModel,
    hasImagePart,
    localModelId,
    MAX_MODEL_ID_CHARS,
    normalizeModelId,
    normalizeThinkingLevel,
    qualifiedModelId,
    qualifyModel,
    resolveDefaultModel,
    withDefaultModel,
} from "./models";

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

describe("model ids", () => {
    test("qualifies and splits provider/model", () => {
        expect(qualifiedModelId("deepseek", "deepseek-flash")).toBe(
            "deepseek/deepseek-flash",
        );
        expect(localModelId("deepseek/deepseek-flash")).toBe("deepseek-flash");
        expect(localModelId("bare-model")).toBe("bare-model");
        // Only the first slash is the provider separator.
        expect(localModelId("together/meta-llama/llama-3")).toBe(
            "meta-llama/llama-3",
        );
    });

    test("scopes an entry to its provider", () => {
        expect(
            qualifyModel("deepseek", {
                id: "deepseek-flash",
                label: "DeepSeek Flash",
                vision: true,
                tools: true,
                reasoning: true,
                thinkingLevels: ["low", "high", "max"],
                contextWindow: 1_000_000,
            }),
        ).toEqual({
            id: "deepseek/deepseek-flash",
            provider: "deepseek",
            label: "DeepSeek Flash",
            vision: true,
            tools: true,
            reasoning: true,
            thinkingLevels: ["low", "high", "max"],
            contextWindow: 1_000_000,
        });
    });

    test("conservative flags keep provider and local label", () => {
        expect(conservativeModelInfo("deepseek/custom-model")).toEqual({
            id: "deepseek/custom-model",
            provider: "deepseek",
            label: "custom-model",
            vision: false,
            tools: true,
            reasoning: true,
            thinkingLevels: [],
            contextWindow: 0,
        });
        expect(conservativeModelInfo("bare").provider).toBe("");
    });

    test("trims and bounds ids to the stored budget", () => {
        expect(normalizeModelId("  model  ")).toBe("model");
        expect(normalizeModelId(42)).toBe("");
        expect(normalizeModelId("x".repeat(80))).toHaveLength(
            MAX_MODEL_ID_CHARS,
        );
    });
});

describe("findChatModel", () => {
    test("matches an exact qualified id", () => {
        expect(findChatModel(MODELS, "test/vision-model")?.label).toBe(
            "Vision",
        );
    });

    test("matches a bare legacy id within the active provider", () => {
        expect(findChatModel(MODELS, "text-model")?.id).toBe("test/text-model");
    });

    test("does not match a qualified id from another provider", () => {
        expect(findChatModel(MODELS, "other/text-model")).toBeUndefined();
    });

    test("returns undefined for unknown ids", () => {
        expect(findChatModel(MODELS, "zzz")).toBeUndefined();
    });
});

describe("resolveDefaultModel", () => {
    test("prefers the configured default", () => {
        expect(resolveDefaultModel(MODELS, "test/text-model")).toBe(
            "test/text-model",
        );
    });

    test("falls back to the first allowed model", () => {
        expect(resolveDefaultModel(MODELS, "not-allowed")).toBe(
            "test/vision-model",
        );
    });

    test("returns null only for an empty list", () => {
        expect(resolveDefaultModel([], "test/text-model")).toBeNull();
    });
});

describe("withDefaultModel", () => {
    test("leaves an already present default alone", () => {
        expect(withDefaultModel(MODELS, "test/text-model")).toEqual(MODELS);
        expect(withDefaultModel(MODELS, "")).toEqual(MODELS);
    });

    test("appends an unknown default with conservative flags", () => {
        const models = withDefaultModel([], "deepseek/custom-model");
        expect(models).toHaveLength(1);
        expect(models[0]).toMatchObject({
            id: "deepseek/custom-model",
            provider: "deepseek",
            label: "custom-model",
            vision: false,
        });
    });
});

describe("normalizeThinkingLevel", () => {
    test("accepts the supported levels", () => {
        expect(normalizeThinkingLevel("low")).toBe("low");
        expect(normalizeThinkingLevel(" HIGH ")).toBe("high");
        expect(normalizeThinkingLevel("max")).toBe("max");
    });

    test("rejects anything else", () => {
        expect(normalizeThinkingLevel("medium")).toBe("");
        expect(normalizeThinkingLevel("")).toBe("");
        expect(normalizeThinkingLevel(42)).toBe("");
    });
});

describe("hasImagePart", () => {
    test("detects image parts in message content", () => {
        expect(
            hasImagePart([
                {
                    role: "user",
                    content: [
                        { type: "text", text: "hi" },
                        { type: "image_url", image_url: { url: "data:," } },
                    ],
                },
            ]),
        ).toBe(true);
    });

    test("returns false for plain text", () => {
        expect(hasImagePart([{ role: "user", content: "hi" }])).toBe(false);
        expect(hasImagePart(undefined)).toBe(false);
    });
});
