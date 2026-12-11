import { describe, expect, test } from "bun:test";

import { requiresAuth } from "./http/auth";
import { bodyRuleFor } from "./http/body";

const MIB = 1024 * 1024;
const KIB = 1024;

describe("API auth boundary", () => {
    test("health is the only open API path", () => {
        expect(requiresAuth("/api/health")).toBe(false);
        expect(requiresAuth("/api/ai/health")).toBe(false);
        expect(requiresAuth("/api/ai/models")).toBe(true);
        expect(requiresAuth("/api/ai/chat/completions")).toBe(true);
        expect(requiresAuth("/api/ai/tools/expenses")).toBe(true);
        expect(requiresAuth("/api/feedback/report")).toBe(true);
        expect(requiresAuth("/api/feedback/upload")).toBe(true);
        expect(requiresAuth("/api/video/compress")).toBe(true);
        expect(requiresAuth("/api/other")).toBe(false);
    });
});

describe("request body caps", () => {
    test("only POST bodies are parsed", () => {
        expect(bodyRuleFor("GET", "/api/ai/chat/completions")).toBeNull();
        expect(bodyRuleFor("POST", "/api/nope")).toBeNull();
    });

    test("each authenticated route keeps its byte cap", () => {
        expect(bodyRuleFor("POST", "/api/ai/chat/completions")?.cap).toBe(
            16 * MIB,
        );
        expect(bodyRuleFor("POST", "/api/ai/sandbox")?.cap).toBe(1 * MIB);
        expect(bodyRuleFor("POST", "/api/ai/tools/url")?.cap).toBe(64 * KIB);
        expect(bodyRuleFor("POST", "/api/feedback/report")?.cap).toBe(8 * KIB);
        expect(bodyRuleFor("POST", "/api/feedback/upload")?.cap).toBe(
            3 * 10 * MIB + 256 * KIB,
        );
        expect(bodyRuleFor("POST", "/api/video/compress")?.cap).toBe(
            50 * MIB + 1 * MIB,
        );
    });
});
