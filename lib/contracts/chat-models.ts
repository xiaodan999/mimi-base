/**
 * Chat model contract shared by the Bun API and the browser.
 *
 * Model ids are provider-qualified: `provider/model` (e.g.
 * `deepseek/deepseek-flash`). The provider table itself stays on the server
 * (`server/ai/providers.ts`); the client only renders what
 * `GET /api/ai/models` returns and never picks an id outside that list.
 */

export const CHAT_THINKING_LEVELS = ["low", "high", "max"] as const;

export type ChatThinkingLevel = (typeof CHAT_THINKING_LEVELS)[number];

/** PocketBase caps `chat_*.model` at 64; every client/store shares the budget. */
export const MAX_MODEL_ID_CHARS = 64;

/** `provider/model` -> `model`; a bare id comes back unchanged. */
export function localModelId(id: string): string {
    const slash = id.indexOf("/");
    return slash === -1 ? id : id.slice(slash + 1);
}

export type ChatModelInfo = {
    /** Provider-qualified id, e.g. `deepseek/deepseek-flash`. */
    id: string;
    /** Provider slug that serves this model, e.g. `deepseek`. */
    provider: string;
    label: string;
    /** Accepts image parts. */
    vision: boolean;
    /** Can call the sandbox / other tools. */
    tools: boolean;
    /** Streams chain of thought (`reasoning_content` deltas). */
    reasoning: boolean;
    /** `reasoning_effort` values the model accepts; empty = not adjustable. */
    thinkingLevels: readonly ChatThinkingLevel[];
    /** Context window in tokens; 0 when unknown. */
    contextWindow: number;
};

export type ChatModelsResponse = {
    models: ChatModelInfo[];
    defaultModel: string;
    keyConfigured: boolean;
};
