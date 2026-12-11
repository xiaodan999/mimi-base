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
 * deploy. A custom OpenAI-compatible endpoint still works through `AI_API_URL`
 * plus an `AI_DEFAULT_MODEL` id the table does not know (conservative flags).
 */

import type { ChatModelInfo } from "../../lib/contracts/chat-models";
import {
    conservativeModelInfo,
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
    /** `AI_CHAT_MODELS`; extra entries, empty = the provider's full catalog. */
    chatModels?: string;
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

export const DEFAULT_PROVIDER_ID = OPENCODE.id;

export function findProvider(raw: unknown): AiProvider | undefined {
    const id = normalizeModelId(raw).toLowerCase();
    return PROVIDERS.find((provider) => provider.id === id);
}

// A broken table is a code bug: fail fast instead of emitting an id that
// PocketBase would reject.
for (const provider of PROVIDERS) {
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

function capabilitiesFor(
    provider: AiProvider,
    localId: string,
): ModelCapabilities {
    const known = provider.models.find((model) => model.id === localId);
    if (known) return known;
    // Unknown-but-configured ids keep working with conservative flags.
    const {
        id: _id,
        provider: _provider,
        ...capabilities
    } = conservativeModelInfo(qualifiedModelId(provider.id, localId));
    return { ...capabilities, id: localId };
}

function fits(id: string): boolean {
    return id.length <= MAX_MODEL_ID_CHARS;
}

/** Resolve `AI_PROVIDER` + `AI_DEFAULT_MODEL` + `AI_CHAT_MODELS` into a policy. */
export function resolveAiPolicy(input: AiPolicyConfig = {}): AiPolicy {
    const warnings: string[] = [];

    const requested = normalizeModelId(input.provider).toLowerCase();
    let provider = findProvider(requested || DEFAULT_PROVIDER_ID);
    if (!provider) {
        warnings.push(
            `AI_PROVIDER "${requested}" is not defined in server/ai/providers.ts; using "${DEFAULT_PROVIDER_ID}"`,
        );
        provider = findProvider(DEFAULT_PROVIDER_ID) as AiProvider;
    }

    const defaultLocal = parseModelRef(
        input.defaultModel,
        provider,
        "AI_DEFAULT_MODEL",
        warnings,
    );

    const entries = (input.chatModels ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter((value) => value !== "");

    const locals: string[] = [];
    if (entries.length === 0) {
        for (const model of provider.models) locals.push(model.id);
    } else {
        for (const entry of entries) {
            const local = parseModelRef(
                entry,
                provider,
                "AI_CHAT_MODELS",
                warnings,
            );
            if (local !== "") locals.push(local);
        }
    }
    // A typo-ed allowlist must not take AI down: fall back to the catalog.
    if (locals.length === 0) {
        for (const model of provider.models) locals.push(model.id);
    }

    const seen = new Set<string>();
    const models: ChatModelInfo[] = [];
    const known = (localId: string) =>
        provider.models.some((model) => model.id === localId);
    for (const local of locals) {
        if (seen.has(local)) continue;
        seen.add(local);
        const id = qualifiedModelId(provider.id, local);
        if (!fits(id)) {
            warnings.push(
                `model id "${id}" exceeds ${MAX_MODEL_ID_CHARS} characters; ignored`,
            );
            continue;
        }
        if (!known(local)) {
            warnings.push(
                `AI_CHAT_MODELS: "${local}" is not defined for provider "${provider.id}"; using conservative capabilities`,
            );
        }
        models.push(
            qualifyModel(provider.id, capabilitiesFor(provider, local)),
        );
    }

    const preferred =
        defaultLocal === "" ? "" : qualifiedModelId(provider.id, defaultLocal);
    if (preferred !== "" && !fits(preferred)) {
        warnings.push(
            `AI_DEFAULT_MODEL "${preferred}" exceeds ${MAX_MODEL_ID_CHARS} characters; using the first model`,
        );
    } else if (preferred !== "" && !models.some((m) => m.id === preferred)) {
        if (!known(defaultLocal)) {
            warnings.push(
                `AI_DEFAULT_MODEL: "${defaultLocal}" is not defined for provider "${provider.id}"; using conservative capabilities`,
            );
        }
        models.push(
            qualifyModel(provider.id, capabilitiesFor(provider, defaultLocal)),
        );
    }

    return {
        provider,
        models,
        defaultModel: resolveDefaultModel(
            models,
            preferred !== "" && fits(preferred) ? preferred : "",
        ),
        warnings,
    };
}
