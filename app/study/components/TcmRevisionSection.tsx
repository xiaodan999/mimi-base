import { useState } from "react";

import {
    TCM_CHECKLIST,
    TCM_CONFUSED,
    TCM_ONE_PAGE,
    TCM_REVISION_TABLES,
} from "../subjects/tcm-nursing/revision";
import { renderRichText } from "./rich-text";
import { useStudy } from "./StudyContext";
import "@/app/study/tcm.css";

type RevisionTab = "sheet" | "confused" | "memo" | "checklist";

const TABS: { id: RevisionTab; label: string }[] = [
    { id: "sheet", label: "一页速记" },
    { id: "confused", label: "易混辨析" },
    { id: "memo", label: "口诀汇总" },
    { id: "checklist", label: "检查清单" },
];

export default function TcmRevisionSection() {
    const { subject, progress, update } = useStudy();
    const [tab, setTab] = useState<RevisionTab>("sheet");
    const checks = progress.widgets?.["__tcm_checklist__"]?.checks ?? [];
    const checked = new Set(checks);
    const doneCount = TCM_CHECKLIST.filter((_, i) =>
        checked.has(`chk-${i}`),
    ).length;

    const toggleCheck = (index: number) => {
        const key = `chk-${index}`;
        const next = checked.has(key)
            ? checks.filter((item) => item !== key)
            : [...checks, key];
        update((current) => ({
            ...current,
            widgets: {
                ...(current.widgets ?? {}),
                __tcm_checklist__: {
                    ...(current.widgets?.__tcm_checklist__ ?? {}),
                    checks: next,
                    updated: Date.now(),
                },
            },
        }));
    };

    const memoCards = subject.cards.filter((card) => card.memo);

    return (
        <div className="tcm-revision">
            <div className="st-card tcm-plan-hero">
                <div className="st-between">
                    <div>
                        <div className="tcm-plan-kicker">
                            LAST-MINUTE REVISION
                        </div>
                        <div className="text-[19px] font-extrabold">
                            《中医护理考试考前冲刺手册》
                        </div>
                        <div className="st-tiny mt-1">
                            高频概念、易混对比、口诀和最后检查清单。考前 10
                            分钟只看这一页；也可以打印/保存为 PDF。
                        </div>
                    </div>
                    <button
                        type="button"
                        className="st-btn sm line tcm-no-print"
                        onClick={() => window.print()}
                    >
                        🖨️ 打印
                    </button>
                </div>
            </div>

            <div className="tcm-visual-tabs tcm-no-print" role="tablist">
                {TABS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={tab === item.id}
                        className={tab === item.id ? "on" : ""}
                        onClick={() => setTab(item.id)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {tab === "sheet" && (
                <div className="tcm-revision-sheet">
                    {TCM_ONE_PAGE.map((section) => (
                        <section
                            key={section.title}
                            className="st-card tcm-revision-block"
                        >
                            <h3>{section.title}</h3>
                            <ul>
                                {section.items.map((item, index) => (
                                    <li key={index}>{renderRichText(item)}</li>
                                ))}
                            </ul>
                        </section>
                    ))}

                    <div className="st-sec">高频对比表</div>
                    {TCM_REVISION_TABLES.map((entry) => (
                        <section
                            key={entry.title}
                            className="st-card tcm-revision-block"
                        >
                            <h3>{entry.title}</h3>
                            <div className="tblwrap">
                                <table className="ktable">
                                    {entry.table.w &&
                                        entry.table.w.length ===
                                            entry.table.head.length && (
                                            <colgroup>
                                                {entry.table.w.map(
                                                    (width, i) => (
                                                        <col
                                                            key={i}
                                                            style={{
                                                                width,
                                                            }}
                                                        />
                                                    ),
                                                )}
                                            </colgroup>
                                        )}
                                    <thead>
                                        <tr>
                                            {entry.table.head.map((head, i) => (
                                                <th key={i}>{head}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {entry.table.rows.map((row, i) => (
                                            <tr key={i}>
                                                {row.map((cell, j) => (
                                                    <td key={j}>
                                                        {renderRichText(cell)}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {entry.table.note && (
                                <div className="tnote">{entry.table.note}</div>
                            )}
                        </section>
                    ))}
                </div>
            )}

            {tab === "confused" && (
                <div className="tcm-revision-confused">
                    {TCM_CONFUSED.map((pair) => (
                        <div className="st-card" key={pair.title}>
                            <div className="text-[14px] font-extrabold">
                                {pair.title}
                            </div>
                            <div className="tcm-confused-row">
                                <span className="st-chip b">A</span>
                                <p>{pair.a}</p>
                            </div>
                            <div className="tcm-confused-row">
                                <span className="st-chip w">B</span>
                                <p>{pair.b}</p>
                            </div>
                            <div className="tcm-confused-key">
                                🔑 {pair.distinguish}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {tab === "memo" && (
                <div>
                    {memoCards.map((card) => {
                        const module = subject.modules.find(
                            (mod) => mod.id === card.m,
                        );
                        return (
                            <div className="st-card" key={card.id}>
                                <div className="st-row" style={{ gap: 8 }}>
                                    <span className="st-chip b">
                                        {module?.name ?? card.m}
                                    </span>
                                    <span className="st-chip">{card.tag}</span>
                                </div>
                                <div className="mt-1 text-[14px] font-extrabold">
                                    {card.t}
                                </div>
                                <div className="tcm-revision-memo mt-1">
                                    🧠 {renderRichText(card.memo ?? "")}
                                </div>
                                {card.trap && (
                                    <div className="trap mt-2">
                                        ⚠️ {renderRichText(card.trap)}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {tab === "checklist" && (
                <div>
                    <div className="st-card">
                        <div className="st-between">
                            <b className="text-[13px]">考前自查清单</b>
                            <span className="st-chip b">
                                {doneCount}/{TCM_CHECKLIST.length}
                            </span>
                        </div>
                        <div className="tcm-fc-progress mt-2">
                            <i
                                style={{
                                    width: `${Math.round(
                                        (doneCount / TCM_CHECKLIST.length) *
                                            100,
                                    )}%`,
                                }}
                            />
                        </div>
                        <div className="st-tiny">
                            能全部打勾，基本可以安心上考场；打勾状态会随账号同步。
                        </div>
                    </div>
                    <div className="tcm-check-list">
                        {TCM_CHECKLIST.map((item, index) => {
                            const key = `chk-${index}`;
                            const on = checked.has(key);
                            return (
                                <button
                                    type="button"
                                    key={key}
                                    className={`tcm-check-item ${on ? "on" : ""}`}
                                    onClick={() => toggleCheck(index)}
                                    aria-pressed={on}
                                >
                                    <span className="tcm-check-box">
                                        {on ? "✓" : ""}
                                    </span>
                                    <span>{item}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="trap tcm-no-print mt-3">
                ⚠️
                本手册为复习整理与教学模拟，不是官方考试大纲或真题；个别术语/参数各版教材与医院规范可能不同，以所在院校教材和医院制度为准。
            </div>
        </div>
    );
}
