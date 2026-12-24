import { useEffect, useMemo, useState } from "react";

import { toast } from "@/lib/toast";

import { bumpDaily } from "../engine";
import { gradeFor, scheduleSrs } from "../scheduling";
import type { Card } from "../types";
import { renderRichText } from "./rich-text";
import { useStudy } from "./StudyContext";
import "@/app/study/tcm.css";

const TAG_ORDER = ["核心", "高频", "易错", "必背", "衍生"];

type Filters = {
    module: string;
    tag: string;
    due: boolean;
};

function cardMatches(card: Card, filters: Filters): boolean {
    if (filters.module !== "all" && card.m !== filters.module) return false;
    if (filters.tag !== "all" && card.tag !== filters.tag) return false;
    return true;
}

function shuffleIds(ids: string[]): string[] {
    const out = ids.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

export default function FlashcardsSection() {
    const { subject, progress, update } = useStudy();
    const [filters, setFilters] = useState<Filters>({
        module: "all",
        tag: "all",
        due: false,
    });
    const [deck, setDeck] = useState<string[]>(() => {
        const all = subject.cards.filter((card) =>
            cardMatches(card, { module: "all", tag: "all", due: false }),
        );
        return shuffleIds(all.map((card) => card.id));
    });
    const [index, setIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [session, setSession] = useState({ right: 0, wrong: 0 });

    const cardById = useMemo(() => {
        const map = new Map<string, Card>();
        for (const card of subject.cards) map.set(card.id, card);
        return map;
    }, [subject.cards]);

    const current = deck.length ? cardById.get(deck[index]) : undefined;
    const currentModule = current
        ? subject.modules.find((mod) => mod.id === current.m)
        : undefined;
    const knownCount = subject.cards.filter(
        (card) => progress.cards[card.id]?.k,
    ).length;
    const dueIds = subject.cards
        .filter((card) => {
            const rec = progress.srs?.[card.id];
            return !rec || rec.due <= Date.now();
        })
        .map((card) => card.id);

    const rebuild = (next: Filters, mode: "keep" | "new" = "new") => {
        const now = Date.now();
        const dueSet = new Set(
            subject.cards
                .filter((card) => {
                    const rec = progress.srs?.[card.id];
                    return !rec || rec.due <= now;
                })
                .map((card) => card.id),
        );
        const pool = subject.cards
            .filter((card) => cardMatches(card, next))
            .filter((card) => !next.due || dueSet.has(card.id))
            .map((card) => card.id);
        setDeck(shuffleIds(pool));
        setFilters(next);
        if (mode === "new") {
            setIndex(0);
            setFlipped(false);
            setSession({ right: 0, wrong: 0 });
        }
    };

    const patchFilters = (patch: Partial<Filters>) => {
        rebuild({ ...filters, ...patch });
    };

    const shuffle = () => {
        if (!deck.length) return;
        setDeck(shuffleIds(deck));
        setIndex(0);
        setFlipped(false);
    };

    const advance = () => {
        if (index + 1 < deck.length) {
            setIndex(index + 1);
            setFlipped(false);
        } else {
            setIndex(deck.length);
            setFlipped(false);
        }
    };

    const rate = (known: boolean) => {
        if (!current) return;
        const now = Date.now();
        update((state) => {
            const base = bumpDaily(state, { cards: 1 });
            const nextCards = {
                ...base.cards,
                [current.id]: {
                    ...base.cards[current.id],
                    seen: 1 as const,
                    k: known ? (1 as const) : (0 as const),
                },
            };
            const nextSrs = {
                ...base.srs,
                [current.id]: scheduleSrs(
                    base.srs?.[current.id],
                    gradeFor(known),
                    now,
                ),
            };
            return { ...base, cards: nextCards, srs: nextSrs };
        });
        setSession((s) => ({
            right: s.right + (known ? 1 : 0),
            wrong: s.wrong + (known ? 0 : 1),
        }));
        advance();
    };

    const tags = [
        ...TAG_ORDER.filter((tag) =>
            subject.cards.some((card) => card.tag === tag),
        ),
        ...Array.from(
            new Set(
                subject.cards
                    .map((card) => card.tag)
                    .filter((tag) => !TAG_ORDER.includes(tag)),
            ),
        ),
    ];

    // 点击筛选后 deck 已由 rebuild 更新；这里只保证外部进度重置时索引合法。
    useEffect(() => {
        if (index > deck.length) setIndex(deck.length);
    }, [deck.length, index]);

    const progressPercent = deck.length
        ? Math.round((Math.min(index, deck.length) / deck.length) * 100)
        : 0;

    return (
        <div className="tcm-flashcards">
            <div className="st-card">
                <div className="st-between">
                    <div>
                        <div className="text-[13px] font-extrabold">
                            🃏 互动闪卡 · {subject.title}
                        </div>
                        <div className="st-tiny mt-1">
                            点击卡面翻面；按“还不熟 /
                            记住了”记录并安排下次复习（SM-2）。
                        </div>
                    </div>
                    <span className="st-chip b">
                        掌握 {knownCount}/{subject.cards.length}
                    </span>
                </div>
                <div className="tcm-fc-stats">
                    <span>
                        🔁 今日到期 <b>{dueIds.length}</b> 张
                    </span>
                    <span>
                        ✅ 本轮会 <b>{session.right}</b>
                    </span>
                    <span>
                        ❌ 本轮再练 <b>{session.wrong}</b>
                    </span>
                </div>
            </div>

            <div className="st-sec">按模块筛选</div>
            <div className="iw-chips wrap tcm-fc-filters">
                <button
                    type="button"
                    className={`iw-chip ${filters.module === "all" ? "on" : ""}`}
                    onClick={() => patchFilters({ module: "all" })}
                >
                    全部
                </button>
                {subject.modules.map((mod) => (
                    <button
                        type="button"
                        key={mod.id}
                        className={`iw-chip ${filters.module === mod.id ? "on" : ""}`}
                        onClick={() => patchFilters({ module: mod.id })}
                    >
                        {mod.icon} {mod.name}
                    </button>
                ))}
            </div>

            <div className="st-sec">难度 / 标签</div>
            <div className="iw-chips wrap tcm-fc-filters">
                <button
                    type="button"
                    className={`iw-chip ${filters.tag === "all" ? "on" : ""}`}
                    onClick={() => patchFilters({ tag: "all" })}
                >
                    全部
                </button>
                {tags.map((tag) => (
                    <button
                        type="button"
                        key={tag}
                        className={`iw-chip ${filters.tag === tag ? "on" : ""}`}
                        onClick={() => patchFilters({ tag })}
                    >
                        {tag}
                    </button>
                ))}
                <button
                    type="button"
                    className={`iw-chip ${filters.due ? "on" : ""}`}
                    onClick={() => patchFilters({ due: !filters.due })}
                    aria-pressed={filters.due}
                >
                    ⏰ 只练到期 <small>{dueIds.length}</small>
                </button>
            </div>

            <div className="st-row tcm-fc-tools">
                <span className="st-tiny">
                    {deck.length
                        ? `第 ${Math.min(index + 1, deck.length)} / ${deck.length} 张`
                        : "这个筛选下没有卡片"}
                </span>
                <span style={{ flex: 1 }} />
                <button
                    type="button"
                    className="st-btn sm ghost"
                    onClick={shuffle}
                    disabled={!deck.length}
                >
                    🔀 打乱
                </button>
                <button
                    type="button"
                    className="st-btn sm line"
                    onClick={() => rebuild(filters)}
                >
                    重来
                </button>
            </div>

            <div className="tcm-fc-progress" aria-hidden="true">
                <i style={{ width: `${progressPercent}%` }} />
            </div>

            {!current ? (
                <div className="st-card st-center tcm-fc-empty">
                    <div style={{ fontSize: 34 }}>🎉</div>
                    <div className="mt-1 text-[15px] font-extrabold">
                        {filters.due
                            ? "今天的到期卡片已经练完了"
                            : "这个筛选下没有卡片，换一个模块或标签吧"}
                    </div>
                    <div className="st-tiny mt-1">
                        {session.right + session.wrong > 0
                            ? `本轮会 ${session.right} 张 · 需再练 ${session.wrong} 张`
                            : "选择“全部”或关闭“只练到期”继续复习。"}
                    </div>
                    <button
                        type="button"
                        className="st-btn mt-3"
                        onClick={() =>
                            rebuild({
                                module: "all",
                                tag: "all",
                                due: false,
                            })
                        }
                    >
                        重新开始一轮
                    </button>
                </div>
            ) : (
                <>
                    <div className="tcm-fc-meta">
                        <span className="st-chip b">{current.tag}</span>
                        <span className="st-chip">
                            {currentModule?.icon} {currentModule?.name}
                        </span>
                        {progress.cards[current.id]?.k ? (
                            <span className="st-chip g">✓ 已标记掌握</span>
                        ) : (
                            <span className="st-chip w">待复习</span>
                        )}
                    </div>

                    <button
                        type="button"
                        className={`flip tcm-fc-flip ${flipped ? "on" : ""}`}
                        onClick={() => setFlipped((value) => !value)}
                        aria-label={`${current.t}，点击翻面`}
                    >
                        <span className="flip-in">
                            <span className="face face-front">
                                <span className="tcm-fc-front-tag">
                                    {currentModule?.icon} {currentModule?.name}
                                </span>
                                <span className="term">{current.t}</span>
                                <span className="hint">
                                    先在心里回忆要点，再点击翻面 👆
                                </span>
                            </span>
                            <span className="face face-back">
                                <span className="bt">要点回顾</span>
                                {current.points?.length ? (
                                    <ul className="tcm-fc-points">
                                        {current.points.map((point, i) => (
                                            <li key={i}>
                                                {renderRichText(point)}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <div className="tcm-fc-points">
                                        {renderRichText(
                                            current.memo ?? current.t,
                                        )}
                                    </div>
                                )}
                                {current.memo && (
                                    <div className="tcm-fc-memo">
                                        🧠 {renderRichText(current.memo)}
                                    </div>
                                )}
                                {current.trap && (
                                    <div className="tcm-fc-trap">
                                        ⚠️ {renderRichText(current.trap)}
                                    </div>
                                )}
                            </span>
                        </span>
                    </button>

                    <div className="tcm-fc-actions">
                        <button
                            type="button"
                            className="st-btn ghost tcm-fc-rate bad"
                            onClick={() => {
                                rate(false);
                                toast("已加入复习队列，10 分钟后到期");
                            }}
                        >
                            ❌ 还不熟
                        </button>
                        <button
                            type="button"
                            className="st-btn ghost tcm-fc-rate skip"
                            onClick={() => {
                                setIndex(Math.min(deck.length, index + 1));
                                setFlipped(false);
                            }}
                        >
                            先跳过 →
                        </button>
                        <button
                            type="button"
                            className="st-btn tcm-fc-rate ok"
                            onClick={() => {
                                rate(true);
                                toast("记住了 ✓ 已安排下次复习");
                            }}
                        >
                            ✅ 记住了
                        </button>
                    </div>
                    <div className="st-tiny st-center mt-2">
                        不熟：10 分钟后重来；会：按 1 → 6 → 递增间隔复习。
                    </div>
                </>
            )}
        </div>
    );
}
