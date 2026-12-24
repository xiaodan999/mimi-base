import { useEffect, useId, useState } from "react";

import type { Card } from "../../../types";
import { ChipRow, Note, WidgetShell } from "../kit";
import { useWidgetState } from "../useWidget";
import "./basics.css";

/* -------------------------------------------------------------------------- */
/* 共用小工具                                                                   */
/* -------------------------------------------------------------------------- */

function prefersReducedMotion(): boolean {
    if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
    ) {
        return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function safeNumber(value: number | undefined, fallback: number): number {
    return typeof value === "number" && Number.isFinite(value)
        ? value
        : fallback;
}

function PlayIcon({ playing }: { playing: boolean }) {
    return (
        <svg viewBox="0 0 12 12" className="tcm-bas-icon" aria-hidden="true">
            {playing ? (
                <>
                    <rect x="2" y="1.5" width="3" height="9" rx="0.8" />
                    <rect x="7" y="1.5" width="3" height="9" rx="0.8" />
                </>
            ) : (
                <path d="M3 1.5v9l7-4.5z" />
            )}
        </svg>
    );
}

/* -------------------------------------------------------------------------- */
/* 1. 阴阳消长与转化                                                             */
/* -------------------------------------------------------------------------- */

type YinYangPhase = {
    id: string;
    label: string;
    sub: string;
    value: number;
    title: string;
    desc: string;
    care: string;
};

const YIN_YANG_PHASES: YinYangPhase[] = [
    {
        id: "yang",
        label: "阳盛",
        sub: "阳胜则热",
        value: 82,
        title: "阳偏盛",
        desc: "阳的一方偏亢，机能活动亢奋、温热征象突出；阴相对不足，属“实热”方向。",
        care: "护理提示：环境凉爽、饮食清淡、补充水分，避免辛辣燥热；具体辨证以四诊合参为准。",
    },
    {
        id: "balance",
        label: "平衡",
        sub: "阴平阳秘",
        value: 50,
        title: "阴阳平衡",
        desc: "阴阳在限度内此消彼长，维持动态平衡，是健康状态的基本概括。",
        care: "护理提示：顺应昼夜四时，饮食有节、起居有常、情志调和。",
    },
    {
        id: "yin",
        label: "阴盛",
        sub: "阴胜则寒",
        value: 18,
        title: "阴偏盛",
        desc: "阴的一方偏盛，寒冷、静敛、抑制表现突出；阳相对不足，属“实寒”方向。",
        care: "护理提示：注意保暖、避免生冷，环境温暖，适当活动以助阳气。",
    },
    {
        id: "transform",
        label: "转化",
        sub: "重阴必阳",
        value: 50,
        title: "相互转化与互根",
        desc: "消长是量的变化；发展到一定程度、具备条件时可向相反方向转化，如“寒极生热，热极生寒”。阴阳又互根互用，“孤阴不生，独阳不长”。",
        care: "护理提示：病情可出现寒热转化，须动态观察、及时报告；互根互用强调阴阳相互依存、相互资生。",
    },
];

function customYinYangReadout(ratio: number): YinYangPhase {
    if (ratio >= 58) {
        return {
            id: "custom",
            label: "自定义",
            sub: "阳偏多",
            value: ratio,
            title: "阳的比例偏高",
            desc: "示意阳的方面偏多：温煦、推动、兴奋相对突出；阴相对偏少。",
            care: "护理提示：饮食清淡、避免辛辣燥热，注意休息与补水；是否属病证须四诊合参。",
        };
    }
    if (ratio <= 42) {
        return {
            id: "custom",
            label: "自定义",
            sub: "阴偏多",
            value: ratio,
            title: "阴的比例偏高",
            desc: "示意阴的方面偏多：宁静、寒凉、抑制相对突出；阳相对偏少。",
            care: "护理提示：注意保暖、避免生冷，环境温暖，适度活动以助阳气；具体辨证以四诊合参为准。",
        };
    }
    return {
        id: "custom",
        label: "自定义",
        sub: "接近平衡",
        value: ratio,
        title: "阴阳接近平衡",
        desc: "阴阳比例接近平衡，示意“阴平阳秘”的动态协调状态。",
        care: "护理提示：顺应四时昼夜，饮食有节、起居有常、情志调和。",
    };
}

export function YinYangWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());

    const explicitPhase = YIN_YANG_PHASES.find(
        (item) => item.id === state.option,
    );
    const phase =
        explicitPhase ??
        (state.option === undefined && state.value === undefined
            ? YIN_YANG_PHASES[1]
            : undefined);
    const ratio = clamp(safeNumber(state.value, phase?.value ?? 50), 0, 100);
    const yin = 100 - ratio;
    const readout = phase ?? customYinYangReadout(ratio);
    const isTransform = phase?.id === "transform";
    const activeIndex = YIN_YANG_PHASES.findIndex(
        (item) => item.id === phase?.id,
    );
    const currentIndex = activeIndex >= 0 ? activeIndex : 1;

    useEffect(() => {
        if (!playing) return;
        const timer = window.setTimeout(() => {
            const next =
                YIN_YANG_PHASES[(currentIndex + 1) % YIN_YANG_PHASES.length];
            patch({ option: next.id, value: next.value, done: 1 });
        }, 2800);
        return () => window.clearTimeout(timer);
    }, [playing, currentIndex, patch]);

    const pickPhase = (id: string) => {
        const next = YIN_YANG_PHASES.find((item) => item.id === id);
        if (!next) return;
        setPlaying(false);
        patch({ option: next.id, value: next.value, done: 1 });
    };

    const stepPhase = (dir: number) => {
        const next =
            YIN_YANG_PHASES[
                (currentIndex + dir + YIN_YANG_PHASES.length) %
                    YIN_YANG_PHASES.length
            ];
        setPlaying(false);
        patch({ option: next.id, value: next.value, done: 1 });
    };

    const setRatio = (next: number) => {
        setPlaying(false);
        patch({ option: "custom", value: clamp(next, 0, 100), done: 1 });
    };

    const togglePlay = () => {
        setPlaying((value) => !value);
        patch({ done: 1 });
    };

    const reset = () => {
        setPlaying(false);
        patch({ option: "balance", value: 50, done: 1 });
    };

    return (
        <WidgetShell hint="点四态或拖滑杆，看太极与阴阳比例如何变化">
            <div className="tcm-bas-yy">
                <svg
                    viewBox="0 0 320 200"
                    className={`tcm-bas-yy-svg ${isTransform ? "is-transform" : ""}`}
                    role="img"
                    aria-label={`阴阳比例示意：阳 ${Math.round(ratio)}%，阴 ${Math.round(yin)}%`}
                >
                    <rect
                        x="6"
                        y="6"
                        width="308"
                        height="188"
                        rx="18"
                        className="tcm-bas-yy-bg"
                    />
                    <text
                        x="160"
                        y="24"
                        textAnchor="middle"
                        className="tcm-bas-yy-caption"
                    >
                        {readout.sub}
                    </text>
                    <g transform="translate(160 104)">
                        {isTransform && (
                            <circle r="76" className="tcm-bas-yy-swap-ring" />
                        )}
                        <circle r="66" className="tcm-bas-yy-ring-bg" />
                        <circle
                            r="66"
                            pathLength={100}
                            className="tcm-bas-yy-ring-yang"
                            strokeDasharray={`${ratio} 100`}
                            transform="rotate(-90)"
                        />
                        <circle
                            r="66"
                            pathLength={100}
                            className="tcm-bas-yy-ring-yin"
                            strokeDasharray={`${yin} 100`}
                            strokeDashoffset={-ratio}
                            transform="rotate(-90)"
                        />
                        <g
                            className={`tcm-bas-yy-taiji ${playing ? "is-live" : ""}`}
                        >
                            <circle r="48" className="tcm-bas-yy-taiji-bg" />
                            <path
                                d="M 0 -48 A 48 48 0 0 0 0 48 A 24 24 0 0 0 0 0 A 24 24 0 0 1 0 -48 Z"
                                className="tcm-bas-yy-taiji-yin"
                            />
                            <circle
                                cx="0"
                                cy="-24"
                                r="8.5"
                                className="tcm-bas-yy-eye-yin"
                            />
                            <circle
                                cx="0"
                                cy="24"
                                r="8.5"
                                className="tcm-bas-yy-eye-yang"
                            />
                            <circle
                                r="48"
                                className="tcm-bas-yy-taiji-outline"
                            />
                        </g>
                    </g>
                    <text
                        x="38"
                        y="100"
                        textAnchor="middle"
                        className="tcm-bas-yy-side"
                    >
                        阴
                    </text>
                    <text
                        x="38"
                        y="117"
                        textAnchor="middle"
                        className="tcm-bas-yy-pct"
                    >
                        {Math.round(yin)}%
                    </text>
                    <text
                        x="282"
                        y="100"
                        textAnchor="middle"
                        className="tcm-bas-yy-side"
                    >
                        阳
                    </text>
                    <text
                        x="282"
                        y="117"
                        textAnchor="middle"
                        className="tcm-bas-yy-pct"
                    >
                        {Math.round(ratio)}%
                    </text>
                </svg>

                <ChipRow
                    options={YIN_YANG_PHASES.map((item) => ({
                        id: item.id,
                        label: item.label,
                        sub: item.sub,
                    }))}
                    value={phase?.id ?? ""}
                    onPick={pickPhase}
                />

                <div className="tcm-bas-actions">
                    <button
                        type="button"
                        className="iw-btn sm"
                        onClick={togglePlay}
                        aria-pressed={playing}
                    >
                        <PlayIcon playing={playing} />
                        {playing ? "暂停演示" : "自动演示"}
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={() => stepPhase(-1)}
                    >
                        上一步
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={() => stepPhase(1)}
                    >
                        下一步
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={reset}
                    >
                        重来
                    </button>
                </div>

                <div className="tcm-bas-yy-slider">
                    <span className="tcm-bas-yy-slider-end yin">
                        阴 {Math.round(yin)}%
                    </span>
                    <input
                        className="tcm-bas-range"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(ratio)}
                        onChange={(event) =>
                            setRatio(Number(event.target.value))
                        }
                        aria-label="阳的比例，0 为纯阴，100 为纯阳"
                    />
                    <span className="tcm-bas-yy-slider-end yang">
                        阳 {Math.round(ratio)}%
                    </span>
                </div>

                <div className="tcm-bas-readout">
                    <div className="tcm-bas-readout-head">
                        <b>{readout.title}</b>
                        <span className="tcm-bas-readout-tag">
                            {readout.sub}
                        </span>
                    </div>
                    <p>{readout.desc}</p>
                    <small>{readout.care}</small>
                </div>

                <Note tone="warn">
                    示意动画：太极旋转、比例与四态仅用于理解阴阳消长、互根与转化，不是字面生理机制，也不是体内真实含量。
                </Note>
            </div>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 2. 五行相生相克                                                               */
/* -------------------------------------------------------------------------- */

type FiveElement = {
    id: string;
    name: string;
    organ: string;
    organPair: string;
    nature: string;
    motto: string;
    emotion: string;
    flavor: string;
    colorClass: string;
    x: number;
    y: number;
};

const FIVE_ELEMENTS: FiveElement[] = [
    {
        id: "wood",
        name: "木",
        organ: "肝",
        organPair: "肝 / 胆",
        nature: "曲直：生长、升发、条达舒畅",
        motto: "木曰曲直",
        emotion: "怒",
        flavor: "酸",
        colorClass: "wood",
        x: 160,
        y: 52,
    },
    {
        id: "fire",
        name: "火",
        organ: "心",
        organPair: "心 / 小肠",
        nature: "炎上：温热、升腾、明亮",
        motto: "火曰炎上",
        emotion: "喜",
        flavor: "苦",
        colorClass: "fire",
        x: 220.9,
        y: 96.2,
    },
    {
        id: "earth",
        name: "土",
        organ: "脾",
        organPair: "脾 / 胃",
        nature: "稼穑：生化、承载、受纳",
        motto: "土爰稼穑",
        emotion: "思",
        flavor: "甘",
        colorClass: "earth",
        x: 197.6,
        y: 167.8,
    },
    {
        id: "metal",
        name: "金",
        organ: "肺",
        organPair: "肺 / 大肠",
        nature: "从革：清洁、肃降、收敛",
        motto: "金曰从革",
        emotion: "悲（忧）",
        flavor: "辛",
        colorClass: "metal",
        x: 122.4,
        y: 167.8,
    },
    {
        id: "water",
        name: "水",
        organ: "肾",
        organPair: "肾 / 膀胱",
        nature: "润下：滋润、下行、寒凉、闭藏",
        motto: "水曰润下",
        emotion: "恐",
        flavor: "咸",
        colorClass: "water",
        x: 99.1,
        y: 96.2,
    },
];

type Point = { x: number; y: number };

function trimSegment(
    from: Point,
    to: Point,
    startPad: number,
    endPad: number,
): { x1: number; y1: number; x2: number; y2: number } {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    return {
        x1: from.x + ux * startPad,
        y1: from.y + uy * startPad,
        x2: to.x - ux * endPad,
        y2: to.y - uy * endPad,
    };
}

const FIVE_ELEMENT_MODES = [
    {
        id: "0",
        label: "相生循环",
        sub: "木→火→土→金→水→木",
    },
    {
        id: "1",
        label: "相克循环",
        sub: "木→土→水→火→金→木",
    },
];

export function FiveElementsWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());
    const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "") || "fe";
    const markerGen = `tcm-bas-fe-gen-${rawId}`;
    const markerKe = `tcm-bas-fe-ke-${rawId}`;

    const selectedIndexRaw = FIVE_ELEMENTS.findIndex(
        (item) => item.id === state.option,
    );
    const selectedIndex = Math.max(selectedIndexRaw, 0);
    const selected = FIVE_ELEMENTS[selectedIndex];
    const mode = state.step === 1 ? 1 : 0;

    const mother = FIVE_ELEMENTS[(selectedIndex + 4) % 5];
    const child = FIVE_ELEMENTS[(selectedIndex + 1) % 5];
    const controlled = FIVE_ELEMENTS[(selectedIndex + 2) % 5];
    const controller = FIVE_ELEMENTS[(selectedIndex + 3) % 5];

    const pickElement = (id: string) => {
        if (!FIVE_ELEMENTS.some((item) => item.id === id)) return;
        patch({ option: id, done: 1 });
    };

    const pickMode = (id: string) => {
        patch({ step: id === "1" ? 1 : 0, done: 1 });
    };

    const togglePlay = () => {
        setPlaying((value) => !value);
        patch({ done: 1 });
    };

    return (
        <WidgetShell hint="点五行节点看生克关系，再切换相生 / 相克循环">
            <div className="tcm-bas-fe">
                <ChipRow
                    options={FIVE_ELEMENT_MODES}
                    value={String(mode)}
                    onPick={pickMode}
                />

                <svg
                    viewBox="0 0 320 200"
                    className={`tcm-bas-fe-svg ${playing ? "" : "paused"}`}
                    role="group"
                    aria-label={`五行${mode === 0 ? "相生" : "相克"}循环，当前选中${selected.name}`}
                >
                    <defs>
                        <marker
                            id={markerGen}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-fe-marker tcm-bas-gen"
                            />
                        </marker>
                        <marker
                            id={markerKe}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-fe-marker tcm-bas-ke"
                            />
                        </marker>
                    </defs>

                    <rect
                        x="6"
                        y="6"
                        width="308"
                        height="188"
                        rx="18"
                        className="tcm-bas-fe-bg"
                    />
                    <text
                        x="160"
                        y="20"
                        textAnchor="middle"
                        className="tcm-bas-fe-caption"
                    >
                        {mode === 0
                            ? "相生循环：木→火→土→金→水→木"
                            : "相克循环：木→土→水→火→金→木"}
                    </text>

                    {FIVE_ELEMENTS.map((from, index) => {
                        const to = FIVE_ELEMENTS[(index + 2) % 5];
                        const seg = trimSegment(from, to, 23, 28);
                        const on = mode === 1;
                        const focus =
                            selectedIndex === index ||
                            selectedIndex === (index + 2) % 5;
                        return (
                            <line
                                key={`ke-${from.id}`}
                                x1={seg.x1}
                                y1={seg.y1}
                                x2={seg.x2}
                                y2={seg.y2}
                                className={`tcm-bas-fe-edge tcm-bas-ke ${on ? "on" : ""} ${focus ? "focus" : ""}`}
                                markerEnd={
                                    on || focus
                                        ? `url(#${markerKe})`
                                        : undefined
                                }
                            />
                        );
                    })}

                    {FIVE_ELEMENTS.map((from, index) => {
                        const to = FIVE_ELEMENTS[(index + 1) % 5];
                        const seg = trimSegment(from, to, 23, 28);
                        const on = mode === 0;
                        const focus =
                            selectedIndex === index ||
                            selectedIndex === (index + 1) % 5;
                        return (
                            <line
                                key={`gen-${from.id}`}
                                x1={seg.x1}
                                y1={seg.y1}
                                x2={seg.x2}
                                y2={seg.y2}
                                className={`tcm-bas-fe-edge tcm-bas-gen ${on ? "on" : ""} ${focus ? "focus" : ""}`}
                                markerEnd={
                                    on || focus
                                        ? `url(#${markerGen})`
                                        : undefined
                                }
                            />
                        );
                    })}

                    {FIVE_ELEMENTS.map((item, index) => {
                        const on = index === selectedIndex;
                        return (
                            <g
                                key={item.id}
                                className={`tcm-bas-fe-node el-${item.colorClass} ${on ? "on" : ""}`}
                                transform={`translate(${item.x} ${item.y})`}
                                role="button"
                                tabIndex={0}
                                aria-label={`${item.name}，${item.organ}`}
                                aria-pressed={on}
                                onClick={() => pickElement(item.id)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        pickElement(item.id);
                                    }
                                }}
                            >
                                {on && (
                                    <circle
                                        r="27"
                                        className="tcm-bas-fe-node-ring"
                                    />
                                )}
                                <circle
                                    r="21"
                                    className="tcm-bas-fe-node-circle"
                                />
                                <text
                                    y="-1"
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    className="tcm-bas-fe-node-name"
                                >
                                    {item.name}
                                </text>
                                <text
                                    y="11"
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    className="tcm-bas-fe-node-organ"
                                >
                                    {item.organ}
                                </text>
                            </g>
                        );
                    })}
                </svg>

                <div className="tcm-bas-fe-legend">
                    <span>
                        <i className="tcm-bas-gen" />
                        相生（资生、促进）
                    </span>
                    <span>
                        <i className="tcm-bas-ke" />
                        相克（制约、抑制）
                    </span>
                </div>

                <div className="tcm-bas-actions">
                    <button
                        type="button"
                        className="iw-btn sm"
                        onClick={togglePlay}
                        aria-pressed={playing}
                    >
                        <PlayIcon playing={playing} />
                        {playing ? "暂停动画" : "播放动画"}
                    </button>
                </div>

                <ChipRow
                    options={FIVE_ELEMENTS.map((item) => ({
                        id: item.id,
                        label: item.name,
                        sub: item.organ,
                    }))}
                    value={selected.id}
                    onPick={pickElement}
                />

                <div className={`tcm-bas-fe-info el-${selected.colorClass}`}>
                    <div className="tcm-bas-fe-info-head">
                        <span className="tcm-bas-fe-badge">
                            {selected.name}
                        </span>
                        <b>{selected.organPair}</b>
                        <small>{selected.motto}</small>
                    </div>
                    <div className="tcm-bas-fe-facts">
                        <div className="wide">
                            <small>特性</small>
                            <span>{selected.nature}</span>
                        </div>
                        <div>
                            <small>脏腑</small>
                            <span>{selected.organPair}</span>
                        </div>
                        <div>
                            <small>五志</small>
                            <span>{selected.emotion}</span>
                        </div>
                        <div>
                            <small>五味</small>
                            <span>{selected.flavor}</span>
                        </div>
                    </div>
                    <div className="tcm-bas-fe-rel">
                        <p>
                            <b>相生</b>：{mother.name} → {selected.name} →{" "}
                            {child.name}
                            <small>生我者母，我生者子</small>
                        </p>
                        <p>
                            <b>相克</b>：{controller.name} → {selected.name} →{" "}
                            {controlled.name}
                            <small>克我者所不胜，我克者所胜</small>
                        </p>
                    </div>
                </div>

                <Note tone="warn">
                    五行是属性与关系模型，不是五种具体物质或解剖器官；生克动画仅作示意，临床辨证须四诊合参。
                </Note>
            </div>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 3. 气血津液关系                                                               */
/* -------------------------------------------------------------------------- */

type QiBloodMode = {
    id: string;
    label: string;
    sub: string;
    title: string;
    desc: string;
    tags: string[];
    caption: string;
};

const QI_BLOOD_MODES: QiBloodMode[] = [
    {
        id: "qi",
        label: "气为血之帅",
        sub: "生血·行血·摄血",
        title: "气为血之帅",
        desc: "气是血液生成与运行的动力：气能生血、行血、摄血。气旺则血充，气行则血行，气摄则血不外溢。",
        tags: ["气能生血", "气能行血", "气能摄血"],
        caption: "气行则血行",
    },
    {
        id: "blood",
        label: "血为气之母",
        sub: "养气·载气",
        title: "血为气之母",
        desc: "血是气的营养来源和载体：血能养气、载气。血足则气旺，血脱则气随血脱。",
        tags: ["血能养气", "血能载气"],
        caption: "血足则气旺",
    },
    {
        id: "fluid",
        label: "气血津液关系",
        sub: "同源互化",
        title: "气血津液关系",
        desc: "气为动力，血与津液为物质基础；津液渗入脉中化血，血中津液渗出濡养，津血同源、相互化生。",
        tags: ["气能生津、行津、摄津", "津能载气", "津血同源"],
        caption: "津血同源 · 气血互用",
    },
];

const QI_BLOOD_CELLS = [
    { x: 6, delay: 0 },
    { x: 56, delay: -0.84 },
    { x: 106, delay: -1.68 },
    { x: 156, delay: -2.52 },
    { x: 206, delay: -3.36 },
];

const QI_BLOOD_QI_DOTS = [
    { x: 12, delay: 0 },
    { x: 92, delay: -1.05 },
    { x: 172, delay: -2.1 },
];

const QI_BLOOD_DROPS = [
    { x: 16, delay: 0 },
    { x: 76, delay: -1.3 },
    { x: 136, delay: -2.6 },
    { x: 196, delay: -3.9 },
];

export function QiBloodWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());
    const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "") || "qb";
    const flowClipId = `tcm-bas-qb-clip-${rawId}`;
    const arrowQi = `tcm-bas-qb-arrow-qi-${rawId}`;
    const arrowBlood = `tcm-bas-qb-arrow-blood-${rawId}`;
    const arrowFluid = `tcm-bas-qb-arrow-fluid-${rawId}`;

    const mode =
        QI_BLOOD_MODES.find((item) => item.id === state.option) ??
        QI_BLOOD_MODES[0];

    const pickMode = (id: string) => {
        if (!QI_BLOOD_MODES.some((item) => item.id === id)) return;
        patch({ option: id, done: 1 });
    };

    const togglePlay = () => {
        setPlaying((value) => !value);
        patch({ done: 1 });
    };

    return (
        <WidgetShell hint="切换模式，看气、血、津液之间的推动与滋养">
            <div className="tcm-bas-qb">
                <ChipRow
                    options={QI_BLOOD_MODES.map((item) => ({
                        id: item.id,
                        label: item.label,
                        sub: item.sub,
                    }))}
                    value={mode.id}
                    onPick={pickMode}
                />

                <svg
                    viewBox="0 0 320 200"
                    className={`tcm-bas-qb-svg ${playing ? "" : "paused"}`}
                    role="img"
                    aria-label={`${mode.title}概念示意`}
                >
                    <defs>
                        <clipPath id={flowClipId}>
                            <rect
                                x="28"
                                y="114"
                                width="264"
                                height="32"
                                rx="16"
                            />
                        </clipPath>
                        <marker
                            id={arrowQi}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-qb-marker qi"
                            />
                        </marker>
                        <marker
                            id={arrowBlood}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-qb-marker blood"
                            />
                        </marker>
                        <marker
                            id={arrowFluid}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-qb-marker fluid"
                            />
                        </marker>
                    </defs>

                    <rect
                        x="6"
                        y="6"
                        width="308"
                        height="188"
                        rx="18"
                        className="tcm-bas-qb-bg"
                    />

                    <g
                        className="tcm-bas-qb-node qi on"
                        transform="translate(70 58)"
                    >
                        <circle r="24" className="tcm-bas-qb-node-circle" />
                        <text
                            y="-2"
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="tcm-bas-qb-node-name"
                        >
                            气
                        </text>
                        <text
                            y="11"
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="tcm-bas-qb-node-sub"
                        >
                            动力
                        </text>
                    </g>

                    <g
                        className={`tcm-bas-qb-node fluid ${mode.id === "fluid" ? "on" : "dim"}`}
                        transform="translate(250 58)"
                    >
                        <circle r="24" className="tcm-bas-qb-node-circle" />
                        <text
                            y="-2"
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="tcm-bas-qb-node-name"
                        >
                            津液
                        </text>
                        <text
                            y="11"
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="tcm-bas-qb-node-sub"
                        >
                            润养
                        </text>
                    </g>

                    <rect
                        x="28"
                        y="114"
                        width="264"
                        height="32"
                        rx="16"
                        className="tcm-bas-qb-vessel"
                    />

                    <g clipPath={`url(#${flowClipId})`}>
                        {(mode.id === "qi" || mode.id === "fluid") &&
                            QI_BLOOD_QI_DOTS.map((dot, index) => (
                                <g
                                    key={`qi-${index}`}
                                    className="tcm-bas-qb-move fast"
                                    style={{
                                        animationDelay: `${dot.delay}s`,
                                    }}
                                >
                                    <circle
                                        cx={dot.x}
                                        cy="121"
                                        r="2.8"
                                        className="tcm-bas-qb-qi-dot"
                                    />
                                </g>
                            ))}

                        {mode.id === "fluid" &&
                            QI_BLOOD_DROPS.map((drop, index) => (
                                <g
                                    key={`drop-${index}`}
                                    className="tcm-bas-qb-move slow"
                                    style={{
                                        animationDelay: `${drop.delay}s`,
                                    }}
                                >
                                    <circle
                                        cx={drop.x}
                                        cy="139"
                                        r="3.5"
                                        className="tcm-bas-qb-drop"
                                    />
                                </g>
                            ))}

                        {QI_BLOOD_CELLS.map((cell, index) => (
                            <g
                                key={`cell-${index}`}
                                className="tcm-bas-qb-move"
                                style={{ animationDelay: `${cell.delay}s` }}
                            >
                                <circle
                                    cx={cell.x}
                                    cy="130"
                                    r="8"
                                    className="tcm-bas-qb-cell"
                                />
                                <circle
                                    cx={cell.x - 2}
                                    cy="128"
                                    r="2.4"
                                    className="tcm-bas-qb-cell-shine"
                                />
                                {mode.id === "blood" && (
                                    <circle
                                        cx={cell.x}
                                        cy="121"
                                        r="2.8"
                                        className="tcm-bas-qb-cell-qi"
                                    />
                                )}
                            </g>
                        ))}
                    </g>

                    {mode.id === "qi" && (
                        <g>
                            <path
                                d="M 84 80 Q 92 98 104 112"
                                className="tcm-bas-qb-arrow qi"
                                markerEnd={`url(#${arrowQi})`}
                            />
                            <path
                                d="M 124 102 H 236"
                                className="tcm-bas-qb-arrow qi"
                                markerEnd={`url(#${arrowQi})`}
                            />
                            <path
                                d="M 246 110 Q 270 130 246 150"
                                className="tcm-bas-qb-arrow qi"
                                markerEnd={`url(#${arrowQi})`}
                            />
                            <text
                                x="112"
                                y="104"
                                className="tcm-bas-qb-arrow-label"
                            >
                                生血
                            </text>
                            <text
                                x="180"
                                y="96"
                                textAnchor="middle"
                                className="tcm-bas-qb-arrow-label"
                            >
                                行血
                            </text>
                            <text
                                x="274"
                                y="106"
                                className="tcm-bas-qb-arrow-label"
                            >
                                摄血
                            </text>
                        </g>
                    )}

                    {mode.id === "blood" && (
                        <g>
                            <path
                                d="M 150 114 Q 120 84 88 78"
                                className="tcm-bas-qb-arrow blood"
                                markerEnd={`url(#${arrowBlood})`}
                            />
                            <text
                                x="128"
                                y="88"
                                className="tcm-bas-qb-arrow-label"
                            >
                                养气
                            </text>
                            <text
                                x="190"
                                y="104"
                                textAnchor="middle"
                                className="tcm-bas-qb-arrow-label"
                            >
                                载气
                            </text>
                        </g>
                    )}

                    {mode.id === "fluid" && (
                        <g>
                            <path
                                d="M 96 46 Q 160 18 224 46"
                                className="tcm-bas-qb-arrow qi"
                                markerEnd={`url(#${arrowQi})`}
                            />
                            <path
                                d="M 224 54 Q 160 34 96 54"
                                className="tcm-bas-qb-arrow fluid"
                                markerEnd={`url(#${arrowFluid})`}
                            />
                            <text
                                x="160"
                                y="18"
                                textAnchor="middle"
                                className="tcm-bas-qb-arrow-label"
                            >
                                气能生津、行津；津能载气
                            </text>
                            <path
                                d="M 80 80 Q 90 100 104 114"
                                className="tcm-bas-qb-arrow qi"
                                markerEnd={`url(#${arrowQi})`}
                            />
                            <path
                                d="M 120 114 Q 104 98 88 84"
                                className="tcm-bas-qb-arrow blood"
                                markerEnd={`url(#${arrowBlood})`}
                            />
                            <path
                                d="M 244 84 L 244 112"
                                className="tcm-bas-qb-arrow fluid"
                                markerEnd={`url(#${arrowFluid})`}
                            />
                            <path
                                d="M 258 112 L 258 84"
                                className="tcm-bas-qb-arrow blood"
                                markerEnd={`url(#${arrowBlood})`}
                            />
                            <text
                                x="266"
                                y="100"
                                className="tcm-bas-qb-arrow-label"
                            >
                                津血同源
                            </text>
                        </g>
                    )}

                    <text
                        x="160"
                        y="164"
                        textAnchor="middle"
                        className="tcm-bas-qb-caption"
                    >
                        {mode.caption}
                    </text>
                    <text
                        x="160"
                        y="180"
                        textAnchor="middle"
                        className="tcm-bas-qb-sub"
                    >
                        血（行于脉中）· 概念示意
                    </text>
                </svg>

                <div className="tcm-bas-actions">
                    <button
                        type="button"
                        className="iw-btn sm"
                        onClick={togglePlay}
                        aria-pressed={playing}
                    >
                        <PlayIcon playing={playing} />
                        {playing ? "暂停动画" : "播放动画"}
                    </button>
                </div>

                <div className="tcm-bas-readout">
                    <div className="tcm-bas-readout-head">
                        <b>{mode.title}</b>
                        <span className="tcm-bas-readout-tag">{mode.sub}</span>
                    </div>
                    <p>{mode.desc}</p>
                    <div className="tcm-bas-qb-tags">
                        {mode.tags.map((tag) => (
                            <span key={tag}>{tag}</span>
                        ))}
                    </div>
                </div>

                <Note tone="warn">
                    概念示意：动画仅用于理解气血津液的相互关系，不是字面生理机制；大失血、休克等急危重症须立即按现代急救流程处理。
                </Note>
            </div>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 4. 十二经脉流注次序与走向                                                     */
/* -------------------------------------------------------------------------- */

type Meridian = {
    id: string;
    name: string;
    short: string;
    dir: string;
    arm: "手" | "足";
    yy: "阴" | "阳";
    organ: string;
    pair: string;
    tip: string;
};

const MERIDIANS: Meridian[] = [
    {
        id: "lu",
        name: "手太阴肺经",
        short: "肺",
        dir: "胸→手",
        arm: "手",
        yy: "阴",
        organ: "肺",
        pair: "大肠",
        tip: "主治咳嗽、气喘、咯血、咽喉痛；列缺、尺泽常用。",
    },
    {
        id: "li",
        name: "手阳明大肠经",
        short: "大肠",
        dir: "手→头",
        arm: "手",
        yy: "阳",
        organ: "大肠",
        pair: "肺",
        tip: "主治头面五官病、热病、上肢痛；合谷、曲池、迎香常用，孕妇合谷慎用。",
    },
    {
        id: "st",
        name: "足阳明胃经",
        short: "胃",
        dir: "头→足",
        arm: "足",
        yy: "阳",
        organ: "胃",
        pair: "脾",
        tip: "主治胃肠病、头面病、下肢痿痛；足三里、天枢、内庭常用。",
    },
    {
        id: "sp",
        name: "足太阴脾经",
        short: "脾",
        dir: "足→胸",
        arm: "足",
        yy: "阴",
        organ: "脾",
        pair: "胃",
        tip: "主治脾胃病、妇科病、水湿证；三阴交、血海常用，孕妇三阴交慎用。",
    },
    {
        id: "ht",
        name: "手少阴心经",
        short: "心",
        dir: "胸→手",
        arm: "手",
        yy: "阴",
        organ: "心",
        pair: "小肠",
        tip: "主治心悸、失眠、健忘及神志病；神门常用。",
    },
    {
        id: "si",
        name: "手太阳小肠经",
        short: "小肠",
        dir: "手→头",
        arm: "手",
        yy: "阳",
        organ: "小肠",
        pair: "心",
        tip: "主治头项、肩背、上肢病及热病；后溪常用。",
    },
    {
        id: "bl",
        name: "足太阳膀胱经",
        short: "膀胱",
        dir: "头→足",
        arm: "足",
        yy: "阳",
        organ: "膀胱",
        pair: "肾",
        tip: "主治头项、腰背、下肢病及背俞相关病证；肺俞、肾俞、委中常用。",
    },
    {
        id: "ki",
        name: "足少阴肾经",
        short: "肾",
        dir: "足→胸",
        arm: "足",
        yy: "阴",
        organ: "肾",
        pair: "膀胱",
        tip: "主治妇科、前阴、腰膝及咽喉病；涌泉、太溪常用。",
    },
    {
        id: "pc",
        name: "手厥阴心包经",
        short: "心包",
        dir: "胸→手",
        arm: "手",
        yy: "阴",
        organ: "心包",
        pair: "三焦",
        tip: "主治心胸病、胃病及神志病；内关常用。",
    },
    {
        id: "sj",
        name: "手少阳三焦经",
        short: "三焦",
        dir: "手→头",
        arm: "手",
        yy: "阳",
        organ: "三焦",
        pair: "心包",
        tip: "主治头面耳目、胁肋及上肢病；外关常用。",
    },
    {
        id: "gb",
        name: "足少阳胆经",
        short: "胆",
        dir: "头→足",
        arm: "足",
        yy: "阳",
        organ: "胆",
        pair: "肝",
        tip: "主治肝胆、头面、胁肋及下肢病；风池、阳陵泉常用。",
    },
    {
        id: "lr",
        name: "足厥阴肝经",
        short: "肝",
        dir: "足→胸",
        arm: "足",
        yy: "阴",
        organ: "肝",
        pair: "胆",
        tip: "主治肝胆病、妇科病、情志病及下肢病；太冲常用。",
    },
];

const MER_RULES = [
    { id: "handYin", label: "手三阴", dir: "胸 → 手" },
    { id: "handYang", label: "手三阳", dir: "手 → 头" },
    { id: "footYang", label: "足三阳", dir: "头 → 足" },
    { id: "footYin", label: "足三阴", dir: "足 → 腹（胸）" },
];

const MER_CENTER = { x: 160, y: 160 };
const MER_RADIUS = 116;

function meridianPoint(angleDeg: number, radius: number): Point {
    const rad = (angleDeg * Math.PI) / 180;
    return {
        x: Number((MER_CENTER.x + radius * Math.cos(rad)).toFixed(2)),
        y: Number((MER_CENTER.y + radius * Math.sin(rad)).toFixed(2)),
    };
}

function meridianAngle(index: number): number {
    return -90 + index * 30;
}

function meridianArcPath(startDeg: number, endDeg: number): string {
    const start = meridianPoint(startDeg, MER_RADIUS);
    const end = meridianPoint(endDeg, MER_RADIUS);
    return `M ${start.x} ${start.y} A ${MER_RADIUS} ${MER_RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

const MER_NODES = MERIDIANS.map((item, index) => ({
    ...item,
    index,
    ...meridianPoint(meridianAngle(index), MER_RADIUS),
}));

const MER_ARCS = MERIDIANS.map((item, index) => ({
    id: item.id,
    yy: item.yy,
    d: meridianArcPath(
        meridianAngle(index) + 9.5,
        meridianAngle(index + 1) - 9.5,
    ),
}));

function meridianRule(item: Meridian): string {
    if (item.arm === "手") {
        return item.yy === "阴" ? "handYin" : "handYang";
    }
    return item.yy === "阳" ? "footYang" : "footYin";
}

export function MeridianWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());
    const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "") || "mer";
    const markerYin = `tcm-bas-mer-yin-${rawId}`;
    const markerYang = `tcm-bas-mer-yang-${rawId}`;

    const optionIndex = MERIDIANS.findIndex((item) => item.id === state.option);
    const fallbackIndex = clamp(
        Math.floor(safeNumber(state.step, 0)),
        0,
        MERIDIANS.length - 1,
    );
    const currentIndex = optionIndex >= 0 ? optionIndex : fallbackIndex;
    const current = MERIDIANS[currentIndex];
    const activeRule = meridianRule(current);

    useEffect(() => {
        if (!playing) return;
        const timer = window.setTimeout(() => {
            const nextIndex = (currentIndex + 1) % MERIDIANS.length;
            const next = MERIDIANS[nextIndex];
            patch({ option: next.id, step: nextIndex, done: 1 });
        }, 1800);
        return () => window.clearTimeout(timer);
    }, [playing, currentIndex, patch]);

    const choose = (index: number) => {
        const nextIndex =
            ((index % MERIDIANS.length) + MERIDIANS.length) % MERIDIANS.length;
        const next = MERIDIANS[nextIndex];
        setPlaying(false);
        patch({ option: next.id, step: nextIndex, done: 1 });
    };

    const togglePlay = () => {
        setPlaying((value) => !value);
        patch({ done: 1 });
    };

    const reset = () => {
        setPlaying(false);
        patch({ option: MERIDIANS[0].id, step: 0, done: 1 });
    };

    return (
        <WidgetShell hint="点经脉或按播放，看十二经脉首尾相接的流注次序">
            <div className="tcm-bas-mer">
                <svg
                    viewBox="0 0 320 320"
                    className={`tcm-bas-mer-svg ${playing ? "" : "paused"}`}
                    role="group"
                    aria-label={`十二经脉流注示意，当前第 ${currentIndex + 1} 位 ${current.name}`}
                >
                    <defs>
                        <marker
                            id={markerYin}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-mer-marker yin"
                            />
                        </marker>
                        <marker
                            id={markerYang}
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="7"
                            markerHeight="7"
                            markerUnits="userSpaceOnUse"
                            orient="auto"
                        >
                            <path
                                d="M0 0 L8 4 L0 8 Z"
                                className="tcm-bas-mer-marker yang"
                            />
                        </marker>
                    </defs>

                    <rect
                        x="6"
                        y="6"
                        width="308"
                        height="308"
                        rx="22"
                        className="tcm-bas-mer-bg"
                    />
                    <circle
                        cx="160"
                        cy="160"
                        r="80"
                        className="tcm-bas-mer-center-ring"
                    />

                    {MER_ARCS.map((arc, index) => {
                        const on = index === currentIndex;
                        return (
                            <path
                                key={arc.id}
                                d={arc.d}
                                className={`tcm-bas-mer-arc ${arc.yy === "阴" ? "yin" : "yang"} ${on ? "on" : ""}`}
                                markerEnd={`url(#${arc.yy === "阴" ? markerYin : markerYang})`}
                            />
                        );
                    })}

                    {MER_NODES.map((item) => {
                        const on = item.index === currentIndex;
                        return (
                            <g
                                key={item.id}
                                className={`tcm-bas-mer-node ${item.yy === "阴" ? "yin" : "yang"} ${on ? "on" : ""}`}
                                transform={`translate(${item.x} ${item.y})`}
                                role="button"
                                tabIndex={0}
                                aria-label={`第 ${item.index + 1} 位，${item.name}，${item.dir}`}
                                aria-pressed={on}
                                onClick={() => choose(item.index)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        choose(item.index);
                                    }
                                }}
                            >
                                {on && (
                                    <circle
                                        r="23"
                                        className="tcm-bas-mer-node-ring"
                                    />
                                )}
                                <circle
                                    r="18"
                                    className="tcm-bas-mer-node-circle"
                                />
                                <text
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    className={`tcm-bas-mer-node-name ${item.short.length === 1 ? "single" : ""}`}
                                >
                                    {item.short}
                                </text>
                            </g>
                        );
                    })}

                    <text
                        x="160"
                        y="132"
                        textAnchor="middle"
                        className="tcm-bas-mer-center-step"
                    >
                        第 {currentIndex + 1} / {MERIDIANS.length} 位
                    </text>
                    <text
                        x="160"
                        y="154"
                        textAnchor="middle"
                        className="tcm-bas-mer-center-name"
                    >
                        {current.name}
                    </text>
                    <text
                        x="160"
                        y="172"
                        textAnchor="middle"
                        className="tcm-bas-mer-center-dir"
                    >
                        {current.dir} · {current.arm}三{current.yy}
                    </text>
                    <text
                        x="160"
                        y="188"
                        textAnchor="middle"
                        className="tcm-bas-mer-center-pair"
                    >
                        属{current.organ}络{current.pair}
                    </text>
                </svg>

                <div className="tcm-bas-actions">
                    <button
                        type="button"
                        className="iw-btn sm"
                        onClick={togglePlay}
                        aria-pressed={playing}
                    >
                        <PlayIcon playing={playing} />
                        {playing ? "暂停流注" : "播放流注"}
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={() => choose(currentIndex - 1)}
                    >
                        上一步
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={() => choose(currentIndex + 1)}
                    >
                        下一步
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={reset}
                    >
                        重来
                    </button>
                </div>

                <div
                    className="tcm-bas-mer-picks"
                    role="group"
                    aria-label="选择十二经脉"
                >
                    {MERIDIANS.map((item, index) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`tcm-bas-mer-pick ${item.yy === "阴" ? "yin" : "yang"} ${index === currentIndex ? "on" : ""}`}
                            onClick={() => choose(index)}
                            aria-pressed={index === currentIndex}
                        >
                            <span>{index + 1}</span>
                            {item.short}
                        </button>
                    ))}
                </div>

                <div className="tcm-bas-mer-rules">
                    {MER_RULES.map((rule) => (
                        <div
                            key={rule.id}
                            className={`tcm-bas-mer-rule ${rule.id === activeRule ? "on" : ""}`}
                        >
                            <b>{rule.label}</b>
                            <span>{rule.dir}</span>
                        </div>
                    ))}
                </div>

                <div className="tcm-bas-mer-info">
                    <div className="tcm-bas-mer-info-head">
                        <b>{current.name}</b>
                        <span
                            className={`tcm-bas-mer-tag ${current.yy === "阴" ? "yin" : "yang"}`}
                        >
                            {current.arm}三{current.yy}
                        </span>
                        <span className="tcm-bas-mer-tag">
                            第 {currentIndex + 1} / {MERIDIANS.length} 位
                        </span>
                    </div>
                    <p>
                        <b>走向：</b>
                        {current.dir}　<b>所属：</b>属{current.organ}络
                        {current.pair}
                    </p>
                    <p className="tcm-bas-mer-tip">{current.tip}</p>
                </div>

                <Note tone="warn">
                    示意：圆环仅表示十二经脉首尾相接的流注次序与走向分类，不是解剖循行路径。交接：表里经在四肢末端，同名阳经在头面，同名阴经在胸部。口诀：肺大胃脾心小肠，膀肾包焦胆肝藏。
                </Note>
            </div>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 5. 望闻问切四诊                                                               */
/* -------------------------------------------------------------------------- */

type DiagnosisStep = {
    id: string;
    char: string;
    name: string;
    key: string;
    observe: string[];
    example: string;
    caution: string;
};

const DIAGNOSIS_STEPS: DiagnosisStep[] = [
    {
        id: "wang",
        char: "望",
        name: "望诊",
        key: "看神、色、形、态与舌象",
        observe: [
            "望神：得神、少神、失神、假神",
            "望色：青赤黄白黑五色主病",
            "望形、态及舌质舌苔",
        ],
        example:
            "自然光下看面色与舌象；重病患者突然面红、言语不休，警惕假神，立即报告。",
        caution: "避免染苔食物与药物；注意保暖、隐私。",
    },
    {
        id: "wen",
        char: "闻",
        name: "闻诊",
        key: "听声音、嗅气味",
        observe: [
            "语声、呼吸、咳嗽、呕吐、呃逆、嗳气",
            "口气、汗、痰涕、呕吐物、二便、病室气味",
            "声高多实热，声低多虚寒；谵语多实，郑声多虚",
        ],
        example:
            "听到咳声重浊或低微、嗅到烂苹果味或血腥味，及时报告并配合检查。",
        caution: "保持通风，尊重隐私；注意年龄、性别与情绪影响。",
    },
    {
        id: "wen-ask",
        char: "问",
        name: "问诊",
        key: "按十问歌系统询问",
        observe: [
            "寒热、汗、头身、二便",
            "饮食、胸腹、聋渴、旧病、病因",
            "妇女问经带，小儿问麻疹等",
        ],
        example:
            "询问寒热汗出、饮食睡眠与经带；避免诱导性提问，危重患者先评估生命体征。",
        caution: "自汗多气虚阳虚，盗汗多阴虚；问诊不能延误抢救。",
    },
    {
        id: "qie",
        char: "切",
        name: "切诊",
        key: "寸口脉诊与按诊",
        observe: [
            "寸口脉：浮沉迟数、虚实滑涩、弦细洪紧",
            "按肌肤、手足、胸腹，辨寒热润燥与喜按拒按",
            "按虚里候宗气，按腧穴寻压痛点",
        ],
        example:
            "诊脉前让患者休息；食指、中指、无名指分别按寸、关、尺，浮中沉取；按腹辨喜按（虚）与拒按（实）。",
        caution: "滑脉可见于妊娠，弦脉可见于老年或紧张；不能仅凭一脉定论。",
    },
];

function WangArt() {
    return (
        <g>
            <circle cx="150" cy="76" r="36" className="tcm-bas-fd-face" />
            <path d="M 120 58 Q 150 38 180 58" className="tcm-bas-fd-hair" />
            <circle cx="136" cy="74" r="3.2" className="tcm-bas-fd-eye" />
            <circle cx="164" cy="74" r="3.2" className="tcm-bas-fd-eye" />
            <path d="M 150 80 Q 146 88 152 89" className="tcm-bas-fd-line" />
            <path d="M 140 98 Q 150 104 160 98" className="tcm-bas-fd-line" />
            <circle cx="206" cy="50" r="16" className="tcm-bas-fd-glass" />
            <path d="M 218 62 L 230 74" className="tcm-bas-fd-glass-handle" />
            <path
                d="M 198 50 Q 206 44 214 50"
                className="tcm-bas-fd-glass-shine"
            />
            <line
                x1="118"
                y1="42"
                x2="118"
                y2="112"
                className="tcm-bas-fd-scan"
            />
            <text
                x="160"
                y="136"
                textAnchor="middle"
                className="tcm-bas-fd-art-caption"
            >
                望神 · 色 · 形 · 态 · 舌象
            </text>
        </g>
    );
}

function WenArt() {
    return (
        <g>
            <path
                d="M 138 44 C 100 44 86 78 100 102 C 110 118 132 120 142 104"
                className="tcm-bas-fd-ear"
            />
            <path
                d="M 128 64 C 112 68 110 88 122 94 C 132 98 136 88 128 80"
                className="tcm-bas-fd-ear-inner"
            />
            <path d="M 158 60 Q 172 76 158 92" className="tcm-bas-fd-wave w1" />
            <path
                d="M 176 48 Q 196 76 176 104"
                className="tcm-bas-fd-wave w2"
            />
            <path
                d="M 194 36 Q 220 76 194 116"
                className="tcm-bas-fd-wave w3"
            />
            <path
                d="M 232 58 Q 240 52 248 58 T 264 58"
                className="tcm-bas-fd-odor o1"
            />
            <path
                d="M 232 72 Q 240 66 248 72 T 264 72"
                className="tcm-bas-fd-odor o2"
            />
            <path
                d="M 232 86 Q 240 80 248 86 T 264 86"
                className="tcm-bas-fd-odor o3"
            />
            <text
                x="160"
                y="136"
                textAnchor="middle"
                className="tcm-bas-fd-art-caption"
            >
                听声音 · 嗅气味
            </text>
        </g>
    );
}

function AskArt() {
    return (
        <g>
            <rect
                x="58"
                y="36"
                width="112"
                height="54"
                rx="16"
                className="tcm-bas-fd-bubble"
            />
            <path
                d="M 86 90 L 82 108 L 104 90 Z"
                className="tcm-bas-fd-bubble"
            />
            <text
                x="114"
                y="70"
                textAnchor="middle"
                className="tcm-bas-fd-question"
            >
                寒热汗？
            </text>
            <rect
                x="164"
                y="70"
                width="96"
                height="44"
                rx="14"
                className="tcm-bas-fd-bubble alt"
            />
            <path
                d="M 232 114 L 244 128 L 216 114 Z"
                className="tcm-bas-fd-bubble alt"
            />
            <circle cx="192" cy="92" r="4" className="tcm-bas-fd-dot d1" />
            <circle cx="210" cy="92" r="4" className="tcm-bas-fd-dot d2" />
            <circle cx="228" cy="92" r="4" className="tcm-bas-fd-dot d3" />
            <text
                x="160"
                y="136"
                textAnchor="middle"
                className="tcm-bas-fd-art-caption"
            >
                十问歌 · 避免诱导性提问
            </text>
        </g>
    );
}

function QieArt() {
    return (
        <g>
            <path
                d="M 46 96 Q 92 86 150 94 L 150 124 Q 96 132 46 116 Z"
                className="tcm-bas-fd-arm"
            />
            <rect
                x="106"
                y="66"
                width="13"
                height="36"
                rx="6.5"
                className="tcm-bas-fd-finger f1"
            />
            <rect
                x="126"
                y="62"
                width="13"
                height="40"
                rx="6.5"
                className="tcm-bas-fd-finger f2"
            />
            <rect
                x="146"
                y="66"
                width="13"
                height="36"
                rx="6.5"
                className="tcm-bas-fd-finger f3"
            />
            <text
                x="132"
                y="54"
                textAnchor="middle"
                className="tcm-bas-fd-small"
            >
                寸 · 关 · 尺
            </text>
            <path
                d="M 178 92 H 204 L 212 72 L 222 112 L 232 84 L 240 92 H 282"
                className="tcm-bas-fd-pulse"
            />
            <text
                x="160"
                y="136"
                textAnchor="middle"
                className="tcm-bas-fd-art-caption"
            >
                寸口脉 · 按诊
            </text>
        </g>
    );
}

function DiagnosisArt({ step, playing }: { step: number; playing: boolean }) {
    return (
        <svg
            viewBox="0 0 320 150"
            className={`tcm-bas-fd-svg ${playing ? "" : "paused"}`}
            aria-hidden="true"
        >
            <rect
                x="6"
                y="6"
                width="308"
                height="138"
                rx="18"
                className="tcm-bas-fd-bg"
            />
            {step === 0 && <WangArt />}
            {step === 1 && <WenArt />}
            {step === 2 && <AskArt />}
            {step === 3 && <QieArt />}
        </svg>
    );
}

export function FourDiagnosisWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const last = DIAGNOSIS_STEPS.length - 1;
    const step = clamp(Math.floor(safeNumber(state.step, 0)), 0, last);
    const [playing, setPlaying] = useState(
        () =>
            !prefersReducedMotion() &&
            clamp(Math.floor(safeNumber(state.step, 0)), 0, last) < last,
    );

    useEffect(() => {
        if (!playing) return;
        if (step >= last) {
            setPlaying(false);
            return;
        }
        const timer = window.setTimeout(() => {
            const next = Math.min(last, step + 1);
            patch({ step: next, done: 1 });
        }, 2800);
        return () => window.clearTimeout(timer);
    }, [playing, step, last, patch]);

    const chooseStep = (index: number) => {
        setPlaying(false);
        patch({ step: clamp(index, 0, last), done: 1 });
    };

    const togglePlay = () => {
        if (playing) {
            setPlaying(false);
            patch({ done: 1 });
            return;
        }
        if (step >= last) {
            patch({ step: 0, done: 1 });
        } else {
            patch({ done: 1 });
        }
        setPlaying(true);
    };

    const replay = () => {
        patch({ step: 0, done: 1 });
        setPlaying(true);
    };

    const current = DIAGNOSIS_STEPS[step];

    return (
        <WidgetShell hint="自动播放四诊，或点步骤查看要点与护理示例">
            <div className="tcm-bas-fd">
                <div
                    className="tcm-bas-fd-steps"
                    role="tablist"
                    aria-label="四诊步骤"
                >
                    {DIAGNOSIS_STEPS.map((item, index) => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={index === step}
                            className={`tcm-bas-fd-step ${index === step ? "on" : ""} ${index < step ? "done" : ""}`}
                            onClick={() => chooseStep(index)}
                        >
                            <span className="tcm-bas-fd-step-num">
                                {index < step ? "✓" : index + 1}
                            </span>
                            <span className="tcm-bas-fd-step-char">
                                {item.char}
                            </span>
                            <span className="tcm-bas-fd-step-name">
                                {item.name}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="tcm-bas-fd-progress" aria-hidden="true">
                    <i
                        style={{
                            width: `${((step + 1) / DIAGNOSIS_STEPS.length) * 100}%`,
                        }}
                    />
                </div>

                <DiagnosisArt step={step} playing={playing} />

                <div className="tcm-bas-fd-panel">
                    <div className="tcm-bas-fd-panel-head">
                        <span className="tcm-bas-fd-badge">
                            第 {step + 1} 步 · {current.name}
                        </span>
                        <b>{current.key}</b>
                    </div>
                    <div className="tcm-bas-fd-block">
                        <small>重点观察</small>
                        <ul>
                            {current.observe.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>
                    <div className="tcm-bas-fd-example">
                        <small>护理示例</small>
                        <p>{current.example}</p>
                    </div>
                    <div className="tcm-bas-fd-caution">
                        <b>注意：</b>
                        {current.caution}
                    </div>
                </div>

                <div className="tcm-bas-actions">
                    <button
                        type="button"
                        className="iw-btn sm"
                        onClick={togglePlay}
                        aria-pressed={playing}
                    >
                        <PlayIcon playing={playing} />
                        {playing ? "暂停" : "播放"}
                    </button>
                    <button
                        type="button"
                        className="iw-btn ghost sm"
                        onClick={replay}
                    >
                        重播
                    </button>
                </div>

                <Note tone="warn">
                    四诊合参：望、闻、问、切各有侧重，须相互补充，不能仅凭一诊（如单一舌象或脉象）定论；动画仅作教学示意。
                </Note>
            </div>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 6. 八纲辨证                                                                   */
/* -------------------------------------------------------------------------- */

type EightSideId = "biao" | "li" | "han" | "re" | "xu" | "shi" | "yin" | "yang";

type EightSide = {
    name: string;
    tone: "yin" | "yang";
    definition: string;
    symptoms: string[];
    care: string;
};

const EIGHT_SIDES: Record<EightSideId, EightSide> = {
    biao: {
        name: "表",
        tone: "yang",
        definition:
            "病位浅在皮毛、肌腠、口鼻，起病急、病程短，多由外邪初袭引起。",
        symptoms: ["恶寒发热并见，头身疼痛", "脉浮，苔薄白", "起病急、病程短"],
        care: "注意保暖、避风寒，观察寒热与汗出；表证未解不宜过早进补。",
    },
    li: {
        name: "里",
        tone: "yin",
        definition:
            "病位深在脏腑、气血、骨髓，可由表证内传、外邪直中或情志饮食劳倦所伤。",
        symptoms: [
            "脏腑症状突出，病程较长",
            "但寒不热或但热不寒",
            "脉沉，苔厚",
        ],
        care: "结合脏腑辨证观察，记录饮食、二便、寒热与舌脉变化。",
    },
    han: {
        name: "寒",
        tone: "yin",
        definition: "阴寒偏盛或阳气不足，以寒冷象为主。",
        symptoms: [
            "恶寒喜暖，肢冷蜷卧",
            "口淡不渴，分泌物清稀",
            "舌淡苔白，脉迟或紧",
        ],
        care: "保暖避寒，饮食温热，观察肢温、二便与痰涎性状。",
    },
    re: {
        name: "热",
        tone: "yang",
        definition: "阳热偏盛或阴虚内热，以热象为主。",
        symptoms: [
            "恶热喜冷，面红目赤",
            "口渴喜冷饮，痰涕黄稠",
            "舌红苔黄，脉数",
        ],
        care: "环境凉爽，清淡饮食，补充水分，观察体温与津液。",
    },
    xu: {
        name: "虚",
        tone: "yin",
        definition: "正气不足，以神疲、声低、喜按、脉无力为主。",
        symptoms: [
            "神疲乏力，气短懒言",
            "疼痛喜按，病程较长",
            "舌淡嫩，脉虚无力",
        ],
        care: "注意休息与营养，避免过劳；补益宜循序渐进。",
    },
    shi: {
        name: "实",
        tone: "yang",
        definition: "邪气亢盛，以声高、拒按、脉实有力为主。",
        symptoms: [
            "声高气粗，疼痛拒按",
            "胸闷腹胀，大便不通",
            "苔厚腻，脉实有力",
        ],
        care: "观察邪实所在，按医嘱通腑、清热或祛邪；注意虚实夹杂。",
    },
    yin: {
        name: "阴",
        tone: "yin",
        definition:
            "八纲总纲之一：里、寒、虚证属阴；也指阴证、阴虚、亡阴等具体证候。",
        symptoms: [
            "里证、寒证、虚证多属阴",
            "阴虚可见五心烦热、潮热盗汗、舌红少苔",
            "亡阴可见汗热黏、烦躁、脉细数",
        ],
        care: "辨清阴证与阴虚、亡阴；亡阴属危重，立即配合现代急救。",
    },
    yang: {
        name: "阳",
        tone: "yang",
        definition:
            "八纲总纲之一：表、热、实证属阳；也指阳证、阳虚、亡阳等具体证候。",
        symptoms: [
            "表证、热证、实证多属阳",
            "阳虚可见畏寒肢冷、神疲便溏、舌淡胖",
            "亡阳可见大汗淋漓、肢冷脉微",
        ],
        care: "辨清阳证与阳虚、亡阳；亡阳属危重，立即配合现代急救。",
    },
};

const EIGHT_PAIRS: {
    id: string;
    label: string;
    desc: string;
    sides: EightSideId[];
}[] = [
    { id: "weizhi", label: "表里", desc: "辨病位浅深", sides: ["biao", "li"] },
    { id: "xingzhi", label: "寒热", desc: "辨疾病性质", sides: ["han", "re"] },
    { id: "xus", label: "虚实", desc: "辨邪正盛衰", sides: ["xu", "shi"] },
    { id: "zonggang", label: "阴阳", desc: "八纲总纲", sides: ["yin", "yang"] },
];

type PracticeItem = {
    stem: string;
    options: string[];
    answer: number;
    exp: string;
};

const EIGHT_PRACTICE: PracticeItem[] = [
    {
        stem: "恶寒发热并见，头身疼痛，脉浮，苔薄白。",
        options: ["表", "里", "虚", "实"],
        answer: 0,
        exp: "起病急、恶寒发热并见、脉浮苔薄白，病位浅在肌表，属表证。",
    },
    {
        stem: "但热不寒，面红口渴，舌红苔黄，脉数。",
        options: ["寒", "热", "虚", "表"],
        answer: 1,
        exp: "热象突出，恶热喜冷、舌红苔黄、脉数，属热证。",
    },
    {
        stem: "神疲乏力，气短懒言，声低，疼痛喜按，脉虚无力。",
        options: ["实", "虚", "表", "热"],
        answer: 1,
        exp: "正气不足，神疲声低、疼痛喜按、脉虚无力，属虚证。",
    },
    {
        stem: "恶寒喜暖，肢冷蜷卧，口淡不渴，痰涎清稀，舌淡苔白，脉迟。",
        options: ["寒", "热", "实", "表"],
        answer: 0,
        exp: "寒冷象明显，分泌物清稀、舌淡苔白、脉迟，属寒证。",
    },
    {
        stem: "声高气粗，疼痛拒按，胸闷腹胀，大便不通，苔厚腻，脉实有力。",
        options: ["虚", "实", "表", "热"],
        answer: 1,
        exp: "邪气亢盛，声高气粗、疼痛拒按、脉实有力，属实证。",
    },
];

function getEightSide(id: string | undefined): EightSide | undefined {
    if (!id) return undefined;
    if (!Object.hasOwn(EIGHT_SIDES, id)) {
        return undefined;
    }
    return EIGHT_SIDES[id as EightSideId];
}

export function EightPrinciplesWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);

    const selected = state.checks ?? (state.option ? [state.option] : ["biao"]);
    const focused = getEightSide(state.option) ?? EIGHT_SIDES.biao;

    const practiceIndex = clamp(
        Math.floor(safeNumber(state.step, 0)),
        0,
        EIGHT_PRACTICE.length - 1,
    );
    const question = EIGHT_PRACTICE[practiceIndex];
    const rawValue = safeNumber(state.value, -1);
    const picked =
        rawValue >= 0 && rawValue < question.options.length
            ? Math.floor(rawValue)
            : -1;
    const answered = picked >= 0;
    const correct = answered && picked === question.answer;

    const pickSide = (sideId: EightSideId) => {
        const pair = EIGHT_PAIRS.find((item) => item.sides.includes(sideId));
        const pairSides = new Set<string>(pair?.sides ?? []);
        const next = selected.filter(
            (id) => id !== sideId && !pairSides.has(id),
        );
        next.push(sideId);
        patch({ option: sideId, checks: next, done: 1 });
    };

    const pickPractice = (index: number) => {
        if (answered) return;
        patch({ value: index, done: 1 });
    };

    const nextPractice = () => {
        if (practiceIndex < EIGHT_PRACTICE.length - 1) {
            patch({ step: practiceIndex + 1, value: -1, done: 1 });
        } else {
            patch({ step: 0, value: -1, done: 1 });
        }
    };

    return (
        <WidgetShell hint="点每一对的一侧看定义与表现，再做辨证小练习">
            <div className="tcm-bas-ep">
                <div className="tcm-bas-ep-banner">
                    <b>阴阳为总纲</b>
                    <span>表、热、实属阳；里、寒、虚属阴。</span>
                </div>

                <div className="tcm-bas-ep-pairs">
                    {EIGHT_PAIRS.map((pair) => (
                        <div className="tcm-bas-ep-pair" key={pair.id}>
                            <div className="tcm-bas-ep-pair-label">
                                <b>{pair.label}</b>
                                <small>{pair.desc}</small>
                            </div>
                            <div
                                className="tcm-bas-ep-pair-opts"
                                role="group"
                                aria-label={`${pair.label}辨证`}
                            >
                                {pair.sides.map((sideId) => {
                                    const side = EIGHT_SIDES[sideId];
                                    const on = selected.includes(sideId);
                                    return (
                                        <button
                                            key={sideId}
                                            type="button"
                                            className={`tcm-bas-ep-side ${side.tone} ${on ? "on" : ""}`}
                                            onClick={() => pickSide(sideId)}
                                            aria-pressed={on}
                                        >
                                            {side.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="tcm-bas-ep-selected">
                    {selected.length > 0 ? (
                        <>
                            已选：
                            {selected
                                .map((id) => getEightSide(id)?.name ?? id)
                                .join(" · ")}
                            <small>仅为分类练习，不等于完整证候</small>
                        </>
                    ) : (
                        <>尚未选择：点击每一对的一侧，组合你的八纲分类</>
                    )}
                </div>

                {focused ? (
                    <div className={`tcm-bas-ep-detail ${focused.tone}`}>
                        <div className="tcm-bas-ep-detail-head">
                            <b>{focused.name}</b>
                            <span className={`tcm-bas-ep-tag ${focused.tone}`}>
                                {focused.tone === "yang" ? "阳" : "阴"}
                            </span>
                        </div>
                        <p>{focused.definition}</p>
                        <div className="tcm-bas-ep-sym">
                            <small>典型表现</small>
                            <ul>
                                {focused.symptoms.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                        <div className="tcm-bas-ep-care">
                            <b>护理提示：</b>
                            {focused.care}
                        </div>
                    </div>
                ) : (
                    <div className="tcm-bas-ep-detail empty">
                        <b>八纲总览</b>
                        <p>
                            表里辨病位浅深，寒热辨疾病性质，虚实辨邪正盛衰，阴阳为总纲。点击任一侧查看定义、典型表现与护理提示。
                        </p>
                    </div>
                )}

                <div className="tcm-bas-ep-practice">
                    <div className="tcm-bas-ep-practice-head">
                        <b>辨证练习</b>
                        <span>
                            第 {practiceIndex + 1} / {EIGHT_PRACTICE.length} 题
                        </span>
                    </div>
                    <p className="tcm-bas-ep-stem">{question.stem}</p>
                    <div
                        className="tcm-bas-ep-options"
                        role="group"
                        aria-label="辨证练习选项"
                    >
                        {question.options.map((option, index) => {
                            const isPicked = picked === index;
                            const isRight =
                                answered && index === question.answer;
                            const isWrong = answered && isPicked && !correct;
                            return (
                                <button
                                    key={option}
                                    type="button"
                                    className={`tcm-bas-ep-opt ${isPicked ? "picked" : ""} ${isRight ? "right" : ""} ${isWrong ? "wrong" : ""}`}
                                    onClick={() => pickPractice(index)}
                                    disabled={answered}
                                    aria-pressed={isPicked}
                                >
                                    {option}
                                </button>
                            );
                        })}
                    </div>
                    {answered && (
                        <div
                            className={`tcm-bas-ep-feedback ${correct ? "ok" : "bad"}`}
                            role="status"
                        >
                            <b>
                                {correct
                                    ? "✓ 回答正确"
                                    : `✗ 正确应为：${question.options[question.answer]}`}
                            </b>
                            <span>{question.exp}</span>
                        </div>
                    )}
                    <div className="tcm-bas-ep-practice-foot">
                        <button
                            type="button"
                            className="iw-btn sm"
                            disabled={!answered}
                            onClick={nextPractice}
                        >
                            {practiceIndex < EIGHT_PRACTICE.length - 1
                                ? "下一题 →"
                                : "重做练习"}
                        </button>
                    </div>
                </div>

                <Note tone="warn">
                    阴阳为总纲：表、热、实属阳；里、寒、虚属阴。八纲可相兼、转化或出现真假，须四诊合参；练习仅为教学示例。
                </Note>
            </div>
        </WidgetShell>
    );
}
