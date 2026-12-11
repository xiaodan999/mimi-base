/**
 * Model identity and lookup helpers.
 *
 * A model id is qualified with the provider that serves it (`provider/model`),
 * so the same local id behind two providers never shares capabilities or
 * stored chat history. Provider tables and policy resolution live in
 * `server/ai/providers.ts`; this module is pure list arithmetic.
 */

import {
    CHAT_THINKING_LEVELS,
    type ChatModelInfo,
    type ChatThinkingLevel,
    localModelId,
    MAX_MODEL_ID_CHARS,
} from "../../lib/contracts/chat-models";

export { CHAT_THINKING_LEVELS, localModelId, MAX_MODEL_ID_CHARS };
export type { ChatModelInfo, ChatThinkingLevel };

/** A model entry before it is scoped to a provider. */
export type ModelCapabilities = {
    /** Provider-local id, e.g. `deepseek-flash`. */
    id: string;
    label: string;
    vision: boolean;
    tools: boolean;
    reasoning: boolean;
    thinkingLevels: readonly ChatThinkingLevel[];
    contextWindow: number;
};

/** Ids are opaque strings; trim only, so odd-but-valid ids survive. */
export function normalizeModelId(value: unknown): string {
    return typeof value === "string"
        ? value.trim().slice(0, MAX_MODEL_ID_CHARS)
        : "";
}

export function qualifiedModelId(provider: string, localId: string): string {
    return `${provider}/${localId}`;
}

/** Scope a provider-local entry to its provider. */
export function qualifyModel(
    provider: string,
    model: ModelCapabilities,
): ChatModelInfo {
    return {
        ...model,
        id: qualifiedModelId(provider, model.id),
        provider,
    };
}

/**
 * Conservative flags for an id the provider table does not describe: no
 * vision, tools allowed, no effort control. Custom ids stay usable without
 * pretending they support features they may not.
 */
export function conservativeModelInfo(id: string): ChatModelInfo {
    return {
        id,
        provider: id.includes("/") ? id.slice(0, id.indexOf("/")) : "",
        label: localModelId(id),
        vision: false,
        tools: true,
        reasoning: true,
        thinkingLevels: [],
        contextWindow: 0,
    };
}

/** Empty string means "use the provider's default effort". */
export function normalizeThinkingLevel(value: unknown): ChatThinkingLevel | "" {
    const level = typeof value === "string" ? value.trim().toLowerCase() : "";
    return (CHAT_THINKING_LEVELS as readonly string[]).includes(level)
        ? (level as ChatThinkingLevel)
        : "";
}

/**
 * Look up a requested id. An exact qualified match wins; a bare id (old
 * bundles, or chat rows stored before qualification) matches the active
 * provider's local id. A qualified id from another provider never matches.
 */
export function findChatModel(
    models: readonly ChatModelInfo[],
    id: string,
): ChatModelInfo | undefined {
    const exact = models.find((model) => model.id === id);
    if (exact) return exact;
    if (id.includes("/")) return undefined;
    return models.find((model) => localModelId(model.id) === id);
}

/**
 * The site default: the preferred qualified id when present, otherwise the
 * first allowed entry. `null` only when the list is empty.
 */
export function resolveDefaultModel(
    models: readonly ChatModelInfo[],
    preferredId: string,
): string | null {
    const preferred = normalizeModelId(preferredId);
    if (preferred && models.some((model) => model.id === preferred)) {
        return preferred;
    }
    return models[0]?.id ?? null;
}

/** Ensure the default is selectable, appending it conservatively when missing. */
export function withDefaultModel(
    models: readonly ChatModelInfo[],
    defaultModel?: string,
): ChatModelInfo[] {
    const list = [...models];
    const preferred = normalizeModelId(defaultModel);
    if (preferred && !list.some((model) => model.id === preferred)) {
        list.push(conservativeModelInfo(preferred));
    }
    return list;
}

/** Does this OpenAI-style message list carry an image part? */
export function hasImagePart(messages: unknown): boolean {
    if (!Array.isArray(messages)) return false;
    for (const message of messages) {
        if (typeof message !== "object" || message === null) continue;
        const content = (message as { content?: unknown }).content;
        if (!Array.isArray(content)) continue;
        for (const part of content) {
            if (typeof part !== "object" || part === null) continue;
            const type = (part as { type?: unknown }).type;
            if (
                type === "image_url" ||
                type === "input_image" ||
                type === "image"
            )
                return true;
        }
    }
    return false;
}
