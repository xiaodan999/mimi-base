import { Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type PersonaDraft = {
    /** Present when editing a saved custom persona; absent for a new one. */
    id?: string;
    name: string;
    icon: string;
    description: string;
    prompt: string;
};

export const EMPTY_PERSONA_DRAFT: PersonaDraft = {
    name: "",
    icon: "💬",
    description: "",
    prompt: "",
};

export type PersonaEditorDialogProps = {
    open: boolean;
    draft: PersonaDraft;
    busy: boolean;
    onOpenChange: (open: boolean) => void;
    onDraftChange: (draft: PersonaDraft) => void;
    onSave: () => void;
};

/**
 * Full editor for a custom scenario. It lives in its own modal so the form
 * never sits inside the persona grid: selecting another card can't leave a
 * stale form open, and the keyboard/scroll handling stays in one place.
 */
export function PersonaEditorDialog({
    open,
    draft,
    busy,
    onOpenChange,
    onDraftChange,
    onSave,
}: PersonaEditorDialogProps) {
    const editing = draft.id !== undefined;
    const icon = draft.icon.trim() || "💬";
    const canSave =
        !busy && draft.name.trim() !== "" && draft.prompt.trim() !== "";

    const patch = (next: Partial<PersonaDraft>) =>
        onDraftChange({ ...draft, ...next });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                mobileSheet
                showCloseButton={false}
                overlayClassName="bg-black/50"
                className="kb-sheet-max gap-0 overflow-y-auto overscroll-contain p-0 max-sm:bottom-[var(--app-kb-inset)]! sm:max-w-lg sm:gap-0 sm:p-0"
            >
                <div
                    aria-hidden="true"
                    className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/30 sm:hidden"
                />
                <div className="flex items-start gap-3 px-5 pt-4 sm:px-6 sm:pt-6">
                    <DialogHeader className="min-w-0 flex-1 text-left">
                        <DialogTitle className="text-lg">
                            {editing ? "编辑场景" : "新建场景"}
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed">
                            场景设定只影响 AI
                            的说话方式和关注点，不会改变它可以使用的功能。
                        </DialogDescription>
                    </DialogHeader>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="关闭"
                        disabled={busy}
                        className="-mt-1 size-9 shrink-0 rounded-full text-muted-foreground"
                        onClick={() => onOpenChange(false)}
                    >
                        <X className="size-4" />
                    </Button>
                </div>

                <div className="flex items-center gap-3 px-5 pt-4 sm:px-6">
                    <span
                        aria-hidden="true"
                        className="grid size-11 shrink-0 place-items-center rounded-xl border border-border/60 bg-card text-2xl shadow-xs"
                    >
                        {icon}
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                            {draft.name.trim() || "场景名称"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                            {draft.description.trim() || "还没有一句话描述"}
                        </p>
                    </div>
                </div>

                <div className="space-y-4 px-5 py-4 sm:px-6">
                    <div className="flex gap-3">
                        <div className="w-20 shrink-0 space-y-1.5">
                            <Label htmlFor="persona-icon">图标</Label>
                            <Input
                                id="persona-icon"
                                value={draft.icon}
                                maxLength={16}
                                className="text-center text-lg"
                                onChange={(event) =>
                                    patch({ icon: event.target.value })
                                }
                            />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                            <Label htmlFor="persona-name">名称</Label>
                            <Input
                                id="persona-name"
                                value={draft.name}
                                maxLength={40}
                                placeholder="比如：甜蜜老公"
                                onChange={(event) =>
                                    patch({ name: event.target.value })
                                }
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="persona-description">
                            一句话描述
                            <span className="ml-1 font-normal text-muted-foreground">
                                （可选）
                            </span>
                        </Label>
                        <Input
                            id="persona-description"
                            value={draft.description}
                            maxLength={120}
                            placeholder="显示在场景卡片上的一句话"
                            onChange={(event) =>
                                patch({ description: event.target.value })
                            }
                        />
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                            <Label htmlFor="persona-prompt">场景设定</Label>
                            <span
                                className={cn(
                                    "text-[11px] tabular-nums",
                                    draft.prompt.length > 7600
                                        ? "text-destructive"
                                        : "text-muted-foreground",
                                )}
                            >
                                {draft.prompt.length}/8000
                            </span>
                        </div>
                        <Textarea
                            id="persona-prompt"
                            value={draft.prompt}
                            rows={6}
                            maxLength={8000}
                            placeholder="希望 AI 怎么配合、擅长什么、要避免什么…"
                            className="min-h-32 resize-none"
                            onChange={(event) =>
                                patch({ prompt: event.target.value })
                            }
                        />
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                            名称和设定是必填项。设定会作为系统提示发给模型，请不要写入密码等敏感信息。
                        </p>
                    </div>
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t border-border bg-background/95 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-6 sm:pb-3">
                    <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => onOpenChange(false)}
                    >
                        取消
                    </Button>
                    <Button
                        disabled={!canSave}
                        aria-busy={busy}
                        onClick={onSave}
                    >
                        {busy && (
                            <Loader2
                                className="mr-2 size-4 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {editing ? "保存修改" : "创建场景"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
