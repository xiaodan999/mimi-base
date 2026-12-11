/**
 * Server-owned model policy for every AI call.
 *
 * `AI_MODEL` is the site default: feature calls omit `model` and the relay
 * injects it, and new chats start on it. `AI_CHAT_MODELS` lists the models a
 * user may additionally pick in `/chat` (comma separated ids); the default is
 * always appended, so the configured model is usable even when the allowlist
 * forgets it. `GET /api/ai/models` returns the effective list.
 *
 * Capability flags drive the UI: a text-only model hides the image attach
 * button, and the relay refuses image parts sent to one anyway. Models with
 * `thinkingLevels` expose the per-conversation reasoning effort picker; the
 * relay rejects an effort the model does not support.
 */

import {
    CHAT_THINKING_LEVELS,
    type ChatModelInfo,
    type ChatThinkingLevel,
} from "../../lib/contracts/chat-models";

export { CHAT_THINKING_LEVELS };
export type { ChatModelInfo, ChatThinkingLevel };

/**
 * The three models the chat exposes. All of them accept images and tools.
 * DeepSeek and GLM can tune reasoning effort; MiMo always thinks at its
 * default level.
 */
const CATALOG: readonly ChatModelInfo[] = [
    {
        id: "deepseek-v4.1-flash",
        label: "DeepSeek V4.1 Flash",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high", "max"],
        contextWindow: 1_000_000,
    },
    {
        id: "glm-5.3-flash",
        label: "GLM-5.3 Flash",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high", "max"],
        contextWindow: 1_000_000,
    },
    {
        id: "mimo-v2.6-flash",
        label: "MiMo 2.6 Flash",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: [],
        contextWindow: 1_048_576,
    },
];

/**
 * Models an operator can enable through `AI_CHAT_MODELS` when `AI_API_URL`
 * points at the provider directly. They are not part of the default catalog
 * (that one describes the OpenCode Go deployment), but unlike an arbitrary id
 * they keep real capabilities: provider label, vision and the thinking levels
 * the provider accepts. `deepseek-v4-pro` is text-only; `deepseek-flash`
 * accepts images. Both expose low/high/max effort.
 */
const PROVIDER_CATALOG: readonly ChatModelInfo[] = [
    {
        id: "deepseek-flash",
        label: "DeepSeek Flash",
        vision: true,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high", "max"],
        contextWindow: 1_000_000,
    },
    {
        id: "deepseek-v4-pro",
        label: "DeepSeek V4 Pro",
        vision: false,
        tools: true,
        reasoning: true,
        thinkingLevels: ["low", "high", "max"],
        contextWindow: 1_000_000,
    },
];

/** Ids are opaque strings; trim only, so odd-but-valid ids survive. */
export function normalizeModelId(value: unknown): string {
    return typeof value === "string" ? value.trim().slice(0, 64) : "";
}

/** Empty string means "use the provider's default effort". */
export function normalizeThinkingLevel(value: unknown): ChatThinkingLevel | "" {
    const level = typeof value === "string" ? value.trim().toLowerCase() : "";
    return (CHAT_THINKING_LEVELS as readonly string[]).includes(level)
        ? (level as ChatThinkingLevel)
        : "";
}

/**
 * Build the effective list. With no `AI_CHAT_MODELS`, the three default
 * catalog models are exposed. With the env set, only those ids are exposed; a
 * known provider model (see `PROVIDER_CATALOG`) keeps its real capabilities,
 * while any other id gets conservative flags (text-only, tools, reasoning, no
 * effort control) and its id as the label. The site default is always
 * appended when missing, so it can be sent and picked like any other model.
 */
export function resolveChatModels(
    rawAllowlist?: string,
    defaultModel?: string,
): ChatModelInfo[] {
    const ids = (rawAllowlist ?? "")
        .split(",")
        .map((value) => normalizeModelId(value))
        .filter((value) => value !== "");

    const models: ChatModelInfo[] = [];
    if (ids.length === 0) {
        models.push(...CATALOG);
    } else {
        const seen = new Set<string>();
        for (const id of ids) {
            if (seen.has(id)) continue;
            seen.add(id);
            models.push(modelInfoFor(id));
        }
    }

    const preferred = normalizeModelId(defaultModel);
    return withDefaultModel(models, preferred);
}

/** Ensure the site default is selectable, appending it when missing. */
export function withDefaultModel(
    models: readonly ChatModelInfo[],
    defaultModel?: string,
): ChatModelInfo[] {
    const list = [...models];
    const preferred = normalizeModelId(defaultModel);
    if (preferred && !list.some((model) => model.id === preferred)) {
        list.push(modelInfoFor(preferred));
    }
    return list;
}

/**
 * The site default: the configured `AI_MODEL` when present in the list, else
 * the first allowed entry. `null` only when the list is empty, which disables
 * AI calls (health/models still answer).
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

/** Metadata for a catalog/provider model; unknown ids are conservative. */
function modelInfoFor(id: string): ChatModelInfo {
    const known =
        CATALOG.find((model) => model.id === id) ??
        PROVIDER_CATALOG.find((model) => model.id === id);
    return (
        known ?? {
            id,
            label: id,
            vision: false,
            tools: true,
            reasoning: true,
            thinkingLevels: [],
            contextWindow: 0,
        }
    );
}

export function findChatModel(
    models: readonly ChatModelInfo[],
    id: string,
): ChatModelInfo | undefined {
    return models.find((model) => model.id === id);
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
