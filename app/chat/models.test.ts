import { describe, expect, test } from "bun:test";

import { resolveConversationModel } from "./models";
import type { ChatModel } from "./types";

function model(id: string, provider: string): ChatModel {
    return {
        id,
        provider,
        label: id,
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high"],
        contextWindow: 200_000,
    };
}

const MODELS: ChatModel[] = [
    model("test/vision-model", "test"),
    model("test/text-model", "test"),
];

describe("resolveConversationModel", () => {
    test("keeps an exact qualified match", () => {
        expect(
            resolveConversationModel(
                MODELS,
                "test/vision-model",
                "test/text-model",
            )?.id,
        ).toBe("test/vision-model");
    });

    test("keeps the same model for a bare legacy id", () => {
        expect(
            resolveConversationModel(MODELS, "text-model", "test/vision-model")
                ?.id,
        ).toBe("test/text-model");
    });

    test("falls back to the default for an unknown or foreign id", () => {
        expect(
            resolveConversationModel(
                MODELS,
                "other/text-model",
                "test/text-model",
            )?.id,
        ).toBe("test/text-model");
        expect(
            resolveConversationModel(MODELS, "gone", "test/vision-model")?.id,
        ).toBe("test/vision-model");
    });

    test("uses the first model when the default is missing too", () => {
        expect(resolveConversationModel(MODELS, "gone", "nope")?.id).toBe(
            "test/vision-model",
        );
    });

    test("returns undefined for an empty list", () => {
        expect(
            resolveConversationModel([], "test/text-model", "test/text-model"),
        ).toBeUndefined();
    });
});
