/**
 * Provider tables and the deployment's active model policy.
 *
 * A provider owns the upstream base URL and the capability metadata for every
 * local model id it serves. Only one provider is active per deployment
 * (`AI_PROVIDER`); its models are offered qualified as `provider/model`, which
 * is the identity stored in chats and cache envelopes. Switching providers is
 * an env change — no code change, no client rebuild.
 *
 * Adding a provider or a model is a code change here, reviewed with the
 * deploy. A provider's table is also its `/chat` list and its upstream base;
 * `AI_DEFAULT_MODEL` must name one of its ids (anything else warns and falls
 * back to the table's first model).
 */

import type { ChatModelInfo } from "../../lib/contracts/chat-models";
import {
    MAX_MODEL_ID_CHARS,
    type ModelCapabilities,
    normalizeModelId,
    qualifiedModelId,
    qualifyModel,
    resolveDefaultModel,
} from "./models";

export type ProviderModel = ModelCapabilities;

export type AiProvider = {
    /** Env-safe slug; also the `provider/` prefix of every model id. */
    id: string;
    label: string;
    /** Upstream base before `/chat/completions`. */
    baseUrl: string;
    models: readonly ProviderModel[];
};

export type AiPolicyConfig = {
    /** `AI_PROVIDER`; unknown values warn and fall back to `opencode`. */
    provider?: string;
    /** `AI_DEFAULT_MODEL`; provider-local or `provider/model`. Empty = first. */
    defaultModel?: string;
    /**
     * Expose the dev-only `emulate` provider (`MIMI_DEV=1`). Production leaves
     * this off so a typo cannot point the relay at localhost.
     */
    includeDev?: boolean;
};

export type AiPolicy = {
    provider: AiProvider;
    models: ChatModelInfo[];
    defaultModel: string | null;
    /** Config problems for the operator log (never sent to clients). */
    warnings: string[];
};

const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,15}$/;

const OPENCODE: AiProvider = {
    id: "opencode",
    label: "OpenCode Go",
    baseUrl: "https://opencode.ai/zen/go/v1",
    models: [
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
    ],
};

const DEEPSEEK: AiProvider = {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    models: [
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
    ],
};

export const PROVIDERS: readonly AiProvider[] = [OPENCODE, DEEPSEEK];

/**
 * Dev-only: points at `bunx emulate --service ai` and reuses the OpenCode
 * catalog, since the emulator accepts any model id. Selectable only with
 * `MIMI_DEV=1` (see `includeDev`), so a deploy never resolves localhost by
 * accident.
 */
const EMULATE: AiProvider = {
    id: "emulate",
    label: "Local emulator",
    baseUrl: "http://127.0.0.1:4000/v1",
    models: OPENCODE.models,
};

export const DEFAULT_PROVIDER_ID = OPENCODE.id;

/** Providers the deployment may select; `emulate` is dev-only. */
export function availableProviders(includeDev = false): readonly AiProvider[] {
    return includeDev ? [...PROVIDERS, EMULATE] : PROVIDERS;
}

export function findProvider(
    raw: unknown,
    includeDev = false,
): AiProvider | undefined {
    const id = normalizeModelId(raw).toLowerCase();
    return availableProviders(includeDev).find(
        (provider) => provider.id === id,
    );
}

// A broken table is a code bug: fail fast instead of emitting an id that
// PocketBase would reject.
for (const provider of [...PROVIDERS, EMULATE]) {
    if (!PROVIDER_ID_PATTERN.test(provider.id)) {
        throw new Error(`invalid AI provider id: ${provider.id}`);
    }
    for (const model of provider.models) {
        const id = qualifiedModelId(provider.id, model.id);
        if (id.length > MAX_MODEL_ID_CHARS) {
            throw new Error(
                `model id exceeds ${MAX_MODEL_ID_CHARS} chars: ${id}`,
            );
        }
    }
}

/**
 * Read an env model reference as a local id for `provider`. A matching
 * `provider/` prefix is stripped; a foreign prefix is reported and ignored.
 */
function parseModelRef(
    raw: unknown,
    provider: AiProvider,
    source: string,
    warnings: string[],
): string {
    const value = normalizeModelId(raw);
    if (value === "") return "";
    const slash = value.indexOf("/");
    if (slash === -1) return value;
    const prefix = value.slice(0, slash).toLowerCase();
    if (prefix === provider.id) return value.slice(slash + 1);
    warnings.push(
        `${source}: "${value}" belongs to provider "${prefix}", not "${provider.id}"; ignored`,
    );
    return "";
}

function fits(id: string): boolean {
    return id.length <= MAX_MODEL_ID_CHARS;
}

/** Resolve `AI_PROVIDER` + `AI_DEFAULT_MODEL` into the deployment's policy. */
export function resolveAiPolicy(input: AiPolicyConfig = {}): AiPolicy {
    const warnings: string[] = [];
    const includeDev = input.includeDev === true;

    const requested = normalizeModelId(input.provider).toLowerCase();
    let provider = findProvider(requested || DEFAULT_PROVIDER_ID, includeDev);
    if (!provider) {
        const hint =
            requested === EMULATE.id && !includeDev
                ? " (dev-only; set MIMI_DEV=1)"
                : "";
        warnings.push(
            `AI_PROVIDER "${requested}" is not available${hint}; using "${DEFAULT_PROVIDER_ID}"`,
        );
        provider = findProvider(DEFAULT_PROVIDER_ID) as AiProvider;
    }

    const defaultLocal = parseModelRef(
        input.defaultModel,
        provider,
        "AI_DEFAULT_MODEL",
        warnings,
    );

    // The provider table is the /chat list; there is no separate allowlist.
    const models: ChatModelInfo[] = [];
    for (const model of provider.models) {
        const id = qualifiedModelId(provider.id, model.id);
        if (!fits(id)) {
            warnings.push(
                `model id "${id}" exceeds ${MAX_MODEL_ID_CHARS} characters; ignored`,
            );
            continue;
        }
        models.push(qualifyModel(provider.id, model));
    }

    let preferred = "";
    if (defaultLocal !== "") {
        if (provider.models.some((model) => model.id === defaultLocal)) {
            preferred = qualifiedModelId(provider.id, defaultLocal);
        } else {
            warnings.push(
                `AI_DEFAULT_MODEL "${defaultLocal}" is not defined for provider "${provider.id}"; using the first model`,
            );
        }
    }

    return {
        provider,
        models,
        defaultModel: resolveDefaultModel(models, preferred),
        warnings,
    };
}
