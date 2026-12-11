/**
 * The deployment's default AI model.
 *
 * Feature calls omit `model`; the relay injects the server's `AI_DEFAULT_MODEL`. The
 * browser still needs the resolved id to stamp cache envelopes and price local
 * usage, so every successful completion reports it back in `X-AI-Model` and
 * the id is persisted. On boot we also ask `GET /api/ai/models` once, which
 * catches a model change made between sessions before old cache entries are
 * reused.
 *
 * When neither source has answered yet the id is `""`; cache reads then skip
 * the model check (one-time upgrade path) and the next response settles it.
 */

import { AI_MODEL_KEY } from "./constants";
import { getAiRelayBaseUrl } from "./endpoint";
import { getAiAuthToken } from "./pb-token";

let current: string | null = null;
let resolved = false;
let request: Promise<string> | null = null;

function readStored(): string | null {
    if (typeof localStorage === "undefined") return null;
    try {
        const value = localStorage.getItem(AI_MODEL_KEY)?.trim();
        return value ? value.slice(0, 64) : null;
    } catch {
        return null;
    }
}

/** Last known default model, or `""` before anything resolved it. */
export function getAiModel(): string {
    if (current === null) current = readStored();
    return current ?? "";
}

/** Record the model the server used (response header or `/models`). */
export function rememberAiModel(id: unknown): void {
    if (typeof id !== "string") return;
    const value = id.trim().slice(0, 64);
    if (!value || value === current) return;
    current = value;
    try {
        localStorage.setItem(AI_MODEL_KEY, value);
    } catch {
        // private mode / quota: keep the in-memory copy
    }
}

/** Forget the in-memory and persisted id (account reset, tests). */
export function resetAiModel(): void {
    current = null;
    resolved = false;
    request = null;
    try {
        localStorage.removeItem(AI_MODEL_KEY);
    } catch {
        // ignore
    }
}

/**
 * Resolve the server default once. A failed attempt is not memoized, so the
 * next call (or the next response header) can still fill it in.
 */
export function resolveAiModel(): Promise<string> {
    if (resolved) return Promise.resolve(getAiModel());
    if (request) return request;

    const base = getAiRelayBaseUrl().trim().replace(/\/+$/, "");
    if (!base) return Promise.resolve(getAiModel());

    request = (async () => {
        const known = getAiModel();
        try {
            const token = getAiAuthToken();
            const res = await fetch(`${base}/models`, {
                headers: token ? { Authorization: token } : {},
            });
            if (!res.ok) return known;
            const body = (await res.json()) as {
                defaultModel?: unknown;
                models?: unknown;
            };
            const ids = Array.isArray(body.models)
                ? body.models
                      .map((model) =>
                          typeof model === "object" && model !== null
                              ? (model as { id?: unknown }).id
                              : undefined,
                      )
                      .filter((id): id is string => typeof id === "string")
                : [];
            const defaultModel =
                typeof body.defaultModel === "string"
                    ? body.defaultModel.trim()
                    : "";
            if (
                defaultModel &&
                (ids.length === 0 || ids.includes(defaultModel))
            ) {
                rememberAiModel(defaultModel);
                resolved = true;
                return defaultModel;
            }
            return known;
        } catch {
            return known;
        }
    })().finally(() => {
        request = null;
    });
    return request;
}
