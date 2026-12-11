import {
    Bug,
    Check,
    Download,
    MoreHorizontal,
    Pencil,
    Pin,
    PinOff,
    Trash2,
    X,
} from "lucide-react";
import { useState } from "react";

import { DEFAULT_PERSONA_NAME } from "@/app/chat/personas";
import type { ChatConversation, ChatModel } from "@/app/chat/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { toastPromise } from "@/lib/toast-promise";

import { ModelPicker } from "./-model-picker";

export type ChatHeaderProps = {
    conversation: ChatConversation;
    models: readonly ChatModel[];
    /** Resolved id; `conversation.model` may still be a pre-qualification one. */
    currentModelId: string;
    thinking: string;
    running: boolean;
    onChangeModel: (modelId: string) => void;
    onChangeThinking: (level: string) => void;
    onRename: (title: string) => Promise<void>;
    onDelete: () => Promise<void>;
    onClearSandbox: () => Promise<void>;
    onTogglePin: () => Promise<void>;
    onExport: () => void;
    /** 反馈问题: opens /feedback with this conversation attached. */
    onReportProblem: () => void;
};

/**
 * Thread header: back to the list, title, model (allowlist picker) and the
 * conversation menu. Renaming/deleting live here; the persona is fixed
 * because the conversation snapshotted it at creation.
 */
export function ChatHeader({
    conversation,
    models,
    currentModelId,
    thinking,
    running,
    onChangeModel,
    onChangeThinking,
    onRename,
    onDelete,
    onClearSandbox,
    onTogglePin,
    onExport,
    onReportProblem,
}: ChatHeaderProps) {
    const [renameOpen, setRenameOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [titleDraft, setTitleDraft] = useState(conversation.title);
    const [busy, setBusy] = useState(false);

    const sandboxCount = Object.keys(conversation.sandboxFiles).length;

    const submitRename = async () => {
        const title = titleDraft.trim();
        if (title === "" || title === conversation.title) {
            setRenameOpen(false);
            return;
        }
        setBusy(true);
        try {
            await toastPromise(onRename(title), {
                loading: "保存中…",
                success: "标题已更新",
                error: "改名失败",
            });
            setRenameOpen(false);
        } catch {
            // toast already shown
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <div className="border-b border-border/70 bg-background/95 px-2 pt-[calc(1rem+env(safe-area-inset-top))] pb-1.5 backdrop-blur-xl lg:pt-6">
                <div className="mx-auto w-full max-w-3xl">
                    <PageHeader
                        compact
                        backTo="/chat"
                        backLabel="返回对话列表"
                        title={conversation.title}
                        description={`${
                            conversation.personaName || DEFAULT_PERSONA_NAME
                        }${running ? " · 正在回复" : ""}`}
                        actions={
                            <>
                                <ModelPicker
                                    models={models}
                                    value={currentModelId}
                                    thinking={thinking}
                                    onChange={onChangeModel}
                                    onThinkingChange={onChangeThinking}
                                    disabled={running}
                                />
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8 shrink-0 rounded-lg text-muted-foreground"
                                            aria-label="对话操作"
                                        >
                                            <MoreHorizontal className="size-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem
                                            className="cursor-pointer"
                                            onClick={() => {
                                                void toastPromise(
                                                    onTogglePin(),
                                                    {
                                                        loading: "处理中…",
                                                        success:
                                                            conversation.pinned
                                                                ? "已取消置顶"
                                                                : "已置顶",
                                                        error: "操作失败",
                                                    },
                                                ).catch(() => {});
                                            }}
                                        >
                                            {conversation.pinned ? (
                                                <PinOff className="mr-2 size-4" />
                                            ) : (
                                                <Pin className="mr-2 size-4" />
                                            )}
                                            {conversation.pinned
                                                ? "取消置顶"
                                                : "置顶"}
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            className="cursor-pointer"
                                            onClick={onExport}
                                        >
                                            <Download className="mr-2 size-4" />
                                            导出 Markdown
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            className="cursor-pointer"
                                            onClick={onReportProblem}
                                        >
                                            <Bug className="mr-2 size-4" />
                                            反馈问题
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            className="cursor-pointer"
                                            onClick={() => {
                                                setTitleDraft(
                                                    conversation.title,
                                                );
                                                setRenameOpen(true);
                                            }}
                                        >
                                            <Pencil className="mr-2 size-4" />
                                            重命名
                                        </DropdownMenuItem>
                                        {sandboxCount > 0 && (
                                            <DropdownMenuItem
                                                className="cursor-pointer"
                                                onClick={() => {
                                                    void toastPromise(
                                                        onClearSandbox(),
                                                        {
                                                            loading: "清理中…",
                                                            success:
                                                                "沙箱文件已清空",
                                                            error: "清理失败",
                                                        },
                                                    ).catch(() => {});
                                                }}
                                            >
                                                <X className="mr-2 size-4" />
                                                清空沙箱（{sandboxCount}{" "}
                                                个文件）
                                            </DropdownMenuItem>
                                        )}
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                                            onClick={() => setDeleteOpen(true)}
                                        >
                                            <Trash2 className="mr-2 size-4" />
                                            删除对话
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </>
                        }
                    />
                </div>
            </div>

            <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>重命名对话</DialogTitle>
                        <DialogDescription>
                            只改标题，不影响消息内容。
                        </DialogDescription>
                    </DialogHeader>
                    <Input
                        value={titleDraft}
                        maxLength={120}
                        autoFocus
                        onChange={(event) => setTitleDraft(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                void submitRename();
                            }
                        }}
                    />
                    <DialogFooter className="flex-row justify-end gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setRenameOpen(false)}
                        >
                            取消
                        </Button>
                        <Button
                            onClick={() => void submitRename()}
                            disabled={busy || titleDraft.trim() === ""}
                        >
                            <Check className="mr-1 size-4" />
                            保存
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title="删除这个对话？"
                description={`「${conversation.title}」及其消息会一起删除，无法恢复。`}
                confirmLabel="删除"
                destructive
                busy={busy}
                onConfirm={async () => {
                    setBusy(true);
                    try {
                        await toastPromise(onDelete(), {
                            loading: "删除中…",
                            success: "对话已删除",
                            error: "删除失败",
                        });
                        setDeleteOpen(false);
                    } catch {
                        // toast already shown
                    } finally {
                        setBusy(false);
                    }
                }}
            />
        </>
    );
}
