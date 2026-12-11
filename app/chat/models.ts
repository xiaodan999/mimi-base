import { localModelId } from "@/lib/contracts/chat-models";

import type { ChatModel } from "./types";

/**
 * Resolve the model a conversation should run on.
 *
 * Stored ids are provider-qualified now (`provider/model`). Conversations
 * saved before that hold a bare id; when the active provider still serves the
 * same local id, keep it instead of silently switching to the default. A
 * qualified id from another provider never matches a local id here.
 */
export function resolveConversationModel(
    models: readonly ChatModel[],
    storedId: string,
    fallbackId: string,
): ChatModel | undefined {
    const exact = models.find((model) => model.id === storedId);
    if (exact) return exact;
    const legacy = storedId.includes("/")
        ? undefined
        : models.find((model) => localModelId(model.id) === storedId);
    return (
        legacy ?? models.find((model) => model.id === fallbackId) ?? models[0]
    );
}
