/**
 * Chat domain types shared by the route, the assistant-ui adapter and the
 * PocketBase mappers.
 *
 * Stored messages keep assistant-ui's part shape (`text` / `reasoning` /
 * `image` / `tool-call`) so a reload can rebuild the thread without a
 * lossy conversion. The model context is built separately (see `prompt.ts`)
 * because reasoning text is display-only.
 */

export type ChatModel = {
    /** Provider-qualified id, e.g. `deepseek/deepseek-flash`. */
    id: string;
    /** Provider slug that serves this model. */
    provider: string;
    label: string;
    vision: boolean;
    tools: boolean;
    reasoning: boolean;
    /** `reasoning_effort` values the model accepts; empty = not adjustable. */
    thinkingLevels: string[];
    /** Context window in tokens; 0 when the server does not know. */
    contextWindow: number;
};

export type ChatRole = "user" | "assistant";

export type ChatToolCallPart = {
    type: "tool-call";
    toolCallId: string;
    toolName: string;
    /** Raw streamed arguments; may be incomplete while running. */
    argsText: string;
    result?: unknown;
    isError?: boolean;
    /**
     * Page images a `read_attachment` call rendered. Tool content is
     * string-only on the wire, so `prompt.ts` re-sends these as a synthetic
     * user message right after the tool result.
     */
    resultImages?: string[];
};

export type ChatTextPart = { type: "text"; text: string };
export type ChatReasoningPart = { type: "reasoning"; text: string };
export type ChatImagePart = {
    type: "image";
    image: string;
    filename?: string;
};

/**
 * A file the assistant handed to the user.
 *
 * - `sandbox` content stays in `chat_conversations.sandbox_files` (path ->
 *   text), so a text/HTML/SVG artifact costs no extra storage. If the file is
 *   cleared later the card degrades to "文件已删除".
 * - `file` is an uploaded `chat_artifacts` record (binary images only). The
 *   file name and collection id are stored here so the URL can be rebuilt
 *   with a fresh protected-file token on every render.
 */
export type ChatArtifactPart =
    | {
          type: "artifact";
          source: "sandbox";
          path: string;
          name: string;
          mime: string;
          caption?: string;
      }
    | {
          type: "artifact";
          source: "file";
          artifactId: string;
          collectionId: string;
          file: string;
          name: string;
          mime: string;
          size: number;
          caption?: string;
      };

/**
 * A file the user attached to a message, stored in `chat_attachments`
 * (owner-scoped, protected file). The browser decodes text and rasterizes
 * PDF pages when the file is picked; the result rides inside this part (and
 * only the newest attachment turn re-sends it upstream — see `prompt.ts`).
 * The stored bytes remain so `read_attachment` can render other pages later.
 */
export type ChatAttachmentPart = {
    type: "attachment";
    attachmentId: string;
    collectionId: string;
    file: string;
    name: string;
    mime: string;
    size: number;
    kind: "pdf" | "text";
    /** PDF page count, when known. */
    pageCount?: number;
    truncated: boolean;
    /** Text decoded in the browser; empty for PDFs. */
    extracted: string;
    /** Inline page images (JPEG data URLs) for vision models. */
    pageImages: string[];
};

export type ChatPart =
    | ChatTextPart
    | ChatReasoningPart
    | ChatImagePart
    | ChatToolCallPart
    | ChatArtifactPart
    | ChatAttachmentPart;

export type ChatMessageStatus = "complete" | "stopped" | "error";

export type ChatUsage = {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
};

export type ChatMessage = {
    id: string;
    conversationId: string;
    role: ChatRole;
    parts: ChatPart[];
    /** Plain text copy for previews and copy-to-clipboard fallbacks. */
    content: string;
    model: string;
    seq: number;
    status: ChatMessageStatus;
    error?: string;
    usage?: ChatUsage;
    createdAt: string;
};

import type { SandboxFiles } from "@/lib/sandbox-protocol";

export type { SandboxFiles };

export type ChatConversation = {
    id: string;
    title: string;
    model: string;
    /** "" = provider default, otherwise "low" / "high" / "max". */
    thinking: string;
    personaId: string;
    personaName: string;
    personaPrompt: string;
    sandboxFiles: SandboxFiles;
    lastMessage: string;
    pinned: boolean;
    createdAt: string;
    updatedAt: string;
};

export type ChatPersona = {
    /** `builtin:*` for code-defined personas, a PB record id otherwise. */
    id: string;
    name: string;
    icon: string;
    description: string;
    prompt: string;
    builtin: boolean;
    /** Short prompts offered on the empty thread; built-ins only. */
    starters?: readonly string[];
};

/** A durable fact the model saved about the user (`memory` tool). */
export type ChatMemory = {
    id: string;
    content: string;
    createdAt: string;
};
