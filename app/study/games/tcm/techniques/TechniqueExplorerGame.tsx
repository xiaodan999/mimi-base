import { useNavigate } from "@tanstack/react-router";
import {
    type CSSProperties,
    useCallback,
    useMemo,
    useRef,
    useState,
} from "react";

import { toast } from "@/lib/toast";

import { useStudy } from "../../../components/StudyContext";
import ResultPanel, { type ResultDetail } from "../../components/ResultPanel";
import { type GameOutcome, recordGame } from "../../meta";
import {
    DEFAULT_TECHNIQUE_ID,
    GAME_ID,
    type Technique,
    TECHNIQUE_DISCLAIMER,
    type TechniqueId,
    TECHNIQUES,
} from "./data";
import {
    type AnswerMap,
    type CheckState,
    firstIncompleteId,
    isChecked,
    nextTechniqueId,
    runStats,
    scoreRun,
    techniqueStats,
    toggleCheck,
} from "./logic";
// 通用实战样式（ResultPanel 的 .gr-* / .g-btn）与本 lazy chunk 一起加载。
import "../../games.css";
import "./techniques.css";

export { GAME_ID };

type Phase = "intro" | "explore" | "result";

type RunResult = {
    outcome: GameOutcome;
    score: number;
    stars: 0 | 1 | 2 | 3;
    correct: number;
    total: number;
    details: ResultDetail[];
};

function accentStyle(technique: Technique): CSSProperties {
    return {
        "--tcmtex-accent": technique.accent,
        "--tcmtex-tint": technique.tint,
    } as CSSProperties;
}

const GAME_STYLE = {
    "--tcmtex-accent": "#fb7185",
    "--tcmtex-tint": "rgba(251, 113, 133, 0.16)",
} as CSSProperties;

function scrollToTop() {
    window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "auto" });
    });
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function resultSubtitle(result: RunResult): string {
    if (result.stars === 3) {
        return `7 项技术全部完成，${result.correct}/${result.total} 题答对，安全要点掌握扎实`;
    }
    if (result.stars === 2) {
        return "完成 7 项技术探索，个别安全要点需要再巩固";
    }
    if (result.stars === 1) {
        return "完成探索，建议回看禁忌证与不良反应处理";
    }
    return "完成探索，建议重新阅读各项技术的安全核对";
}

/* ---------------- 图标与示意图 ---------------- */

function TechniqueIcon({ id }: { id: TechniqueId }) {
    const common = {
        className: "tcmtex-icon",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
        "aria-hidden": true,
    };

    switch (id) {
        case "moxibustion":
            return (
                <svg {...common}>
                    <path d="M16.5 3.5 10 11" />
                    <path d="M9 12c-1.5 1.6-2.2 2.9-2.2 4.2a4 4 0 0 0 8 0c0-1.3-.7-2.6-2.2-4.2" />
                    <path d="M12 19c-.6.5-.9 1-.9 1.6" />
                </svg>
            );
        case "cupping":
            return (
                <svg {...common}>
                    <path d="M8 4h8l2.5 13a2 2 0 0 1-2 2.3H7.5a2 2 0 0 1-2-2.3L8 4Z" />
                    <path d="M7.2 9.5h9.6" />
                    <path d="M12 14v3" />
                    <path d="m10.5 15.5 1.5-1.5 1.5 1.5" />
                </svg>
            );
        case "guasha":
            return (
                <svg {...common}>
                    <rect
                        x="4.5"
                        y="7.5"
                        width="15"
                        height="8"
                        rx="4"
                        transform="rotate(-25 12 11.5)"
                    />
                    <path d="M4 19c3-1 5-1 8 0s5 1 8 0" />
                </svg>
            );
        case "acupressure":
            return (
                <svg {...common}>
                    <path d="M9.5 4.5a2.5 2.5 0 0 1 5 0v7.5a2.5 2.5 0 0 1-5 0V4.5Z" />
                    <path d="M12 14.5v2" />
                    <circle cx="12" cy="19" r="2.5" />
                    <path d="M7 17.5c-1 .7-1.6 1.6-1.6 2.7M17 17.5c1 .7 1.6 1.6 1.6 2.7" />
                </svg>
            );
        case "auricular":
            return (
                <svg {...common}>
                    <path d="M16 4c-5-.6-9 2.4-9 7 0 3.8 2.6 6.7 5.7 6.4 1.8-.2 2.7-1.4 2.3-2.7-.4-1.2-2.1-1.1-2.5-2.2-.4-1.3.8-2.4 2.5-2.8 2.2-.6 2.7-3.2 1-4.8" />
                    <path d="M11 9.5c1.2-.8 2.8-.6 3.6.6" />
                    <circle cx="9" cy="14" r="1" />
                </svg>
            );
        case "herbal-soak":
            return (
                <svg {...common}>
                    <path d="M4 12h16l-2 6.5a2 2 0 0 1-1.9 1.5H7.9a2 2 0 0 1-1.9-1.5L4 12Z" />
                    <path d="M8 9c-.8-1 .8-1.8 0-3M12 9c-.8-1 .8-1.8 0-3M16 9c-.8-1 .8-1.8 0-3" />
                    <path d="M7 16h10" />
                </svg>
            );
        case "acupoint-patch":
            return (
                <svg {...common}>
                    <rect x="5" y="5" width="14" height="14" rx="3.5" />
                    <circle cx="12" cy="12" r="3" />
                    <path d="M12 7.5v1M12 15.5v1M7.5 12h1M15.5 12h1" />
                </svg>
            );
    }
}

function visualContent(id: TechniqueId) {
    switch (id) {
        case "moxibustion":
            return (
                <>
                    <text className="tcmtex-vis-sub" x="30" y="36">
                        温和灸
                    </text>
                    <rect
                        className="tcmtex-vis-skin"
                        x="26"
                        y="146"
                        width="288"
                        height="28"
                        rx="14"
                    />
                    <text className="tcmtex-vis-dark" x="44" y="164">
                        施灸部位
                    </text>
                    <line
                        className="tcmtex-vis-tool-stroke"
                        x1="238"
                        y1="50"
                        x2="178"
                        y2="98"
                    />
                    <circle
                        className="tcmtex-vis-glow"
                        cx="178"
                        cy="98"
                        r="17"
                    />
                    <circle
                        className="tcmtex-vis-core"
                        cx="178"
                        cy="98"
                        r="6"
                    />
                    <path
                        className="tcmtex-vis-heat"
                        d="M148 138 Q142 130 148 122 Q154 114 148 108"
                    />
                    <path
                        className="tcmtex-vis-heat tcmtex-delay-1"
                        d="M170 138 Q164 130 170 122 Q176 114 170 108"
                    />
                    <path
                        className="tcmtex-vis-heat tcmtex-delay-2"
                        d="M192 138 Q186 130 192 122 Q198 114 192 108"
                    />
                    <line
                        className="tcmtex-vis-dash"
                        x1="214"
                        y1="104"
                        x2="214"
                        y2="146"
                    />
                    <line
                        className="tcmtex-vis-soft"
                        x1="208"
                        y1="104"
                        x2="220"
                        y2="104"
                    />
                    <line
                        className="tcmtex-vis-soft"
                        x1="208"
                        y1="146"
                        x2="220"
                        y2="146"
                    />
                    <text className="tcmtex-vis-label" x="224" y="128">
                        约 2–3 cm
                    </text>
                    <text className="tcmtex-vis-label" x="258" y="70">
                        艾条
                    </text>
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        温热舒适 · 皮肤微红 · 防烫伤
                    </text>
                </>
            );
        case "cupping":
            return (
                <>
                    <path
                        className="tcmtex-vis-skin"
                        d="M28 154 Q104 150 132 150 Q170 132 208 150 Q252 150 312 154 L312 174 Q170 166 28 174 Z"
                    />
                    <text
                        className="tcmtex-vis-dark"
                        x="170"
                        y="164"
                        textAnchor="middle"
                    >
                        皮肤微隆起
                    </text>
                    <path
                        className="tcmtex-vis-tool"
                        d="M148 70 Q148 58 170 58 Q192 58 192 70 L212 142 Q170 152 128 142 Z"
                    />
                    <ellipse
                        className="tcmtex-vis-tool"
                        cx="170"
                        cy="143"
                        rx="42"
                        ry="7"
                    />
                    <circle
                        className="tcmtex-vis-tool-fill"
                        cx="170"
                        cy="52"
                        r="5"
                    />
                    <g className="tcmtex-vis-suction">
                        <path
                            className="tcmtex-vis-line"
                            d="M152 128 V102 M146 108 L152 100 L158 108"
                        />
                        <path
                            className="tcmtex-vis-line"
                            d="M188 128 V102 M182 108 L188 100 L194 108"
                        />
                    </g>
                    <text className="tcmtex-vis-label" x="60" y="92">
                        负压吸附
                    </text>
                    <path className="tcmtex-vis-dash" d="M112 96 L132 108" />
                    <text className="tcmtex-vis-label" x="232" y="86">
                        罐具
                    </text>
                    <path className="tcmtex-vis-dash" d="M228 90 L206 102" />
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        留罐 10–15 分钟 · 负压适度 · 防起泡
                    </text>
                </>
            );
        case "guasha":
            return (
                <>
                    <rect
                        className="tcmtex-vis-skin"
                        x="26"
                        y="132"
                        width="288"
                        height="36"
                        rx="18"
                    />
                    <text className="tcmtex-vis-dark" x="44" y="156">
                        施术部位
                    </text>
                    <g transform="rotate(-32 150 64)">
                        <rect
                            className="tcmtex-vis-tool"
                            x="96"
                            y="48"
                            width="108"
                            height="32"
                            rx="16"
                        />
                        <rect
                            className="tcmtex-vis-soft"
                            x="108"
                            y="57"
                            width="84"
                            height="14"
                            rx="7"
                        />
                    </g>
                    <text className="tcmtex-vis-label" x="220" y="56">
                        刮痧板约 45°
                    </text>
                    <line
                        className="tcmtex-vis-arrow-line"
                        x1="56"
                        y1="114"
                        x2="280"
                        y2="114"
                    />
                    <path
                        className="tcmtex-vis-arrow"
                        d="M286 114 l-13 -7 v14 z"
                    />
                    <text
                        className="tcmtex-vis-label"
                        x="170"
                        y="104"
                        textAnchor="middle"
                    >
                        单向刮拭
                    </text>
                    <g className="tcmtex-vis-dots">
                        <circle cx="196" cy="148" r="3.2" />
                        <circle cx="214" cy="154" r="2.8" />
                        <circle cx="232" cy="146" r="3" />
                        <circle cx="250" cy="154" r="2.6" />
                    </g>
                    <text
                        className="tcmtex-vis-label"
                        x="268"
                        y="128"
                        textAnchor="end"
                    >
                        痧点
                    </text>
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        先涂介质 · 约 45° 单向刮 · 不强求出痧
                    </text>
                </>
            );
        case "acupressure":
            return (
                <>
                    <rect
                        className="tcmtex-vis-skin"
                        x="30"
                        y="132"
                        width="280"
                        height="40"
                        rx="20"
                    />
                    <text className="tcmtex-vis-dark" x="50" y="157">
                        施术部位
                    </text>
                    <rect
                        className="tcmtex-vis-tool"
                        x="156"
                        y="38"
                        width="48"
                        height="94"
                        rx="24"
                    />
                    <path
                        className="tcmtex-vis-soft"
                        d="M166 52 Q180 44 194 52"
                    />
                    <path
                        className="tcmtex-vis-soft"
                        d="M204 50 Q244 58 240 96 Q236 114 218 110"
                    />
                    <path className="tcmtex-vis-soft" d="M168 78 H192" />
                    <circle
                        className="tcmtex-vis-core"
                        cx="180"
                        cy="140"
                        r="7"
                    />
                    <ellipse
                        className="tcmtex-vis-ring"
                        cx="180"
                        cy="140"
                        rx="18"
                        ry="6"
                    />
                    <ellipse
                        className="tcmtex-vis-ring tcmtex-delay-1"
                        cx="180"
                        cy="140"
                        rx="28"
                        ry="9"
                    />
                    <ellipse
                        className="tcmtex-vis-ring tcmtex-delay-2"
                        cx="180"
                        cy="140"
                        rx="38"
                        ry="12"
                    />
                    <text className="tcmtex-vis-label" x="42" y="60">
                        拇指指腹
                    </text>
                    <path className="tcmtex-vis-dash" d="M92 64 L150 72" />
                    <text className="tcmtex-vis-label" x="234" y="142">
                        穴位
                    </text>
                    <path className="tcmtex-vis-dash" d="M230 138 L190 140" />
                    <text className="tcmtex-vis-sub" x="54" y="94">
                        酸胀为度
                    </text>
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        力度由轻到重 · 酸胀为度 · 避开危险部位
                    </text>
                </>
            );
        case "auricular":
            return (
                <>
                    <path
                        className="tcmtex-vis-tool"
                        d="M162 40 C116 36 84 66 86 108 C88 148 120 174 154 168 C172 165 180 152 176 138 C172 124 152 128 148 112 C144 96 158 84 176 80 C198 74 200 50 162 40 Z"
                    />
                    <path
                        className="tcmtex-vis-soft"
                        d="M150 62 C126 64 110 86 114 112 C118 136 136 150 154 148"
                    />
                    <path
                        className="tcmtex-vis-soft"
                        d="M136 98 Q146 90 158 94"
                    />
                    <g transform="translate(128 88)">
                        <rect
                            className="tcmtex-vis-patch"
                            x="-9"
                            y="-9"
                            width="18"
                            height="18"
                            rx="4"
                        />
                        <circle
                            className="tcmtex-vis-seed"
                            cx="0"
                            cy="0"
                            r="3.2"
                        />
                        <circle
                            className="tcmtex-vis-ring"
                            cx="0"
                            cy="0"
                            r="13"
                        />
                    </g>
                    <g transform="translate(118 116)">
                        <rect
                            className="tcmtex-vis-patch"
                            x="-9"
                            y="-9"
                            width="18"
                            height="18"
                            rx="4"
                        />
                        <circle
                            className="tcmtex-vis-seed"
                            cx="0"
                            cy="0"
                            r="3.2"
                        />
                    </g>
                    <g transform="translate(140 138)">
                        <rect
                            className="tcmtex-vis-patch"
                            x="-9"
                            y="-9"
                            width="18"
                            height="18"
                            rx="4"
                        />
                        <circle
                            className="tcmtex-vis-seed"
                            cx="0"
                            cy="0"
                            r="3.2"
                        />
                    </g>
                    <text className="tcmtex-vis-label" x="210" y="70">
                        耳穴贴
                    </text>
                    <text className="tcmtex-vis-sub" x="210" y="86">
                        王不留行籽
                    </text>
                    <text className="tcmtex-vis-label" x="210" y="114">
                        每日按压 3–5 次
                    </text>
                    <text className="tcmtex-vis-sub" x="210" y="132">
                        保持耳廓干燥
                    </text>
                    <text className="tcmtex-vis-sub" x="210" y="150">
                        留置 3–5 天
                    </text>
                    <path className="tcmtex-vis-dash" d="M206 74 L158 82" />
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        酸胀为度 · 不按破皮肤 · 红肿即取下
                    </text>
                </>
            );
        case "herbal-soak":
            return (
                <>
                    <text
                        className="tcmtex-vis-label"
                        x="170"
                        y="30"
                        textAnchor="middle"
                    >
                        先熏后洗
                    </text>
                    <path
                        className="tcmtex-vis-heat"
                        d="M148 100 C136 88 160 78 148 64 C138 52 156 42 152 34"
                    />
                    <path
                        className="tcmtex-vis-heat tcmtex-delay-1"
                        d="M180 100 C168 88 192 78 180 64 C170 52 188 42 184 34"
                    />
                    <path
                        className="tcmtex-vis-heat tcmtex-delay-2"
                        d="M212 100 C200 88 224 78 212 64 C202 52 220 42 216 34"
                    />
                    <path
                        className="tcmtex-vis-tool"
                        d="M80 108 L250 108 L236 160 Q232 170 220 170 L110 170 Q98 170 94 160 Z"
                    />
                    <ellipse
                        className="tcmtex-vis-rim"
                        cx="165"
                        cy="108"
                        rx="85"
                        ry="12"
                    />
                    <path
                        className="tcmtex-vis-water"
                        d="M98 122 Q132 114 165 122 Q198 130 232 122"
                    />
                    <text
                        className="tcmtex-vis-label"
                        x="165"
                        y="148"
                        textAnchor="middle"
                    >
                        药液
                    </text>
                    <rect
                        className="tcmtex-vis-tool"
                        x="258"
                        y="86"
                        width="12"
                        height="60"
                        rx="6"
                    />
                    <circle
                        className="tcmtex-vis-tool-fill"
                        cx="264"
                        cy="146"
                        r="8"
                    />
                    <line
                        className="tcmtex-vis-line"
                        x1="264"
                        y1="98"
                        x2="264"
                        y2="140"
                    />
                    <text className="tcmtex-vis-label" x="278" y="102">
                        38–42℃
                    </text>
                    <text className="tcmtex-vis-sub" x="278" y="118">
                        水温计
                    </text>
                    <text className="tcmtex-vis-sub" x="24" y="68">
                        蒸汽距 20–30 cm
                    </text>
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        先熏后洗 · 水温计测温 · 防烫伤
                    </text>
                </>
            );
        case "acupoint-patch":
            return (
                <>
                    <rect
                        className="tcmtex-vis-skin"
                        x="26"
                        y="132"
                        width="288"
                        height="38"
                        rx="19"
                    />
                    <text className="tcmtex-vis-dark" x="46" y="157">
                        施术部位
                    </text>
                    <rect
                        className="tcmtex-vis-tool"
                        x="126"
                        y="76"
                        width="88"
                        height="62"
                        rx="12"
                    />
                    <rect
                        className="tcmtex-vis-soft"
                        x="138"
                        y="88"
                        width="64"
                        height="38"
                        rx="8"
                    />
                    <circle
                        className="tcmtex-vis-glow"
                        cx="170"
                        cy="107"
                        r="17"
                    />
                    <circle
                        className="tcmtex-vis-core"
                        cx="170"
                        cy="107"
                        r="8"
                    />
                    <circle
                        className="tcmtex-vis-line-circle"
                        cx="78"
                        cy="92"
                        r="18"
                    />
                    <path
                        className="tcmtex-vis-line"
                        d="M78 92 V80 M78 92 L88 98"
                    />
                    <text
                        className="tcmtex-vis-sub"
                        x="78"
                        y="124"
                        textAnchor="middle"
                    >
                        遵医嘱
                    </text>
                    <text className="tcmtex-vis-label" x="228" y="84">
                        穴位贴敷
                    </text>
                    <text className="tcmtex-vis-sub" x="228" y="104">
                        定时观察皮肤
                    </text>
                    <text className="tcmtex-vis-label" x="228" y="124">
                        灼痛即取下
                    </text>
                    <text
                        className="tcmtex-vis-caption"
                        x="170"
                        y="196"
                        textAnchor="middle"
                    >
                        清洁待干 · 定时观察 · 灼痛/水泡即取
                    </text>
                </>
            );
    }
}

function TechniqueVisual({ technique }: { technique: Technique }) {
    return (
        <svg
            className="tcmtex-vis"
            viewBox="0 0 340 210"
            role="img"
            aria-label={`${technique.name}教学示意图：${technique.keySafety}`}
        >
            <rect
                className="tcmtex-vis-stage"
                x="6"
                y="6"
                width="328"
                height="198"
                rx="20"
            />
            {visualContent(technique.id)}
        </svg>
    );
}

/* ---------------- 安全核对与随堂小测 ---------------- */

function ChecklistCard({
    technique,
    checks,
    onToggle,
    onGoQuiz,
}: {
    technique: Technique;
    checks: CheckState;
    onToggle: (checkId: string) => void;
    onGoQuiz: () => void;
}) {
    const done = technique.safetyChecks.filter((item) =>
        isChecked(checks, technique.id, item.id),
    ).length;
    const total = technique.safetyChecks.length;
    const allDone = done === total;

    return (
        <section
            className={`tcmtex-card tcmtex-check ${allDone ? "done" : ""}`}
            aria-labelledby={`tcmtex-check-title-${technique.id}`}
        >
            <div className="tcmtex-card-head">
                <div>
                    <span className="tcmtex-card-kicker">STEP 01</span>
                    <h2 id={`tcmtex-check-title-${technique.id}`}>安全核对</h2>
                </div>
                <span className={`tcmtex-count ${allDone ? "done" : ""}`}>
                    {done}/{total}
                </span>
            </div>
            <p className="tcmtex-card-lead">
                逐项确认后再作答随堂小测；核对状态会保留在本项技术中。
            </p>
            <div className="tcmtex-checks">
                {technique.safetyChecks.map((item) => {
                    const checked = isChecked(checks, technique.id, item.id);
                    return (
                        <label
                            key={item.id}
                            className={`tcmtex-check-item ${
                                checked ? "on" : ""
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggle(item.id)}
                            />
                            <span
                                className="tcmtex-check-box"
                                aria-hidden="true"
                            >
                                {checked ? "✓" : ""}
                            </span>
                            <span className="tcmtex-check-copy">
                                <b>{item.title}</b>
                                <small>{item.hint}</small>
                            </span>
                        </label>
                    );
                })}
            </div>
            <div className="tcmtex-check-foot" role="status" aria-live="polite">
                {allDone ? (
                    <>
                        <span>安全核对完成，可以开始随堂小测。</span>
                        <button
                            type="button"
                            className="tcmtex-btn sm"
                            onClick={onGoQuiz}
                        >
                            去小测 ↓
                        </button>
                    </>
                ) : (
                    `还有 ${total - done} 项待核对。`
                )}
            </div>
        </section>
    );
}

function QuizCard({
    technique,
    checksComplete,
    answers,
    onAnswer,
}: {
    technique: Technique;
    checksComplete: boolean;
    answers: AnswerMap;
    onAnswer: (questionId: string, optionIndex: number) => void;
}) {
    const answeredCount = technique.quiz.filter(
        (question) => answers[question.id] !== undefined,
    ).length;

    return (
        <section
            className={`tcmtex-card tcmtex-quiz ${
                checksComplete ? "" : "locked"
            }`}
            aria-labelledby={`tcmtex-quiz-title-${technique.id}`}
        >
            <div className="tcmtex-card-head">
                <div>
                    <span className="tcmtex-card-kicker">STEP 02</span>
                    <h2 id={`tcmtex-quiz-title-${technique.id}`}>随堂小测</h2>
                </div>
                <span className="tcmtex-count">
                    {answeredCount}/{technique.quiz.length}
                </span>
            </div>
            <p className="tcmtex-card-lead">
                {checksComplete
                    ? "每题选择后立即显示对错与解析，作答后不可更改。"
                    : "先完成上方「安全核对」，小测才会解锁。"}
            </p>
            <div className="tcmtex-questions">
                {technique.quiz.map((question, questionIndex) => {
                    const selected = answers[question.id];
                    const answered = selected !== undefined;
                    const isCorrect = selected === question.answer;
                    return (
                        <div
                            key={question.id}
                            className={`tcmtex-question ${
                                answered ? (isCorrect ? "ok" : "bad") : ""
                            }`}
                        >
                            <div className="tcmtex-q-head">
                                <span className="tcmtex-q-num">
                                    Q{questionIndex + 1}
                                </span>
                                <p>{question.stem}</p>
                            </div>
                            <div
                                className="tcmtex-options"
                                role="group"
                                aria-label={`第 ${questionIndex + 1} 题选项`}
                            >
                                {question.options.map((option, optionIndex) => {
                                    const chosen = selected === optionIndex;
                                    const revealCorrect =
                                        answered &&
                                        optionIndex === question.answer;
                                    const revealWrong = chosen && !isCorrect;
                                    return (
                                        <button
                                            key={option}
                                            type="button"
                                            className={`tcmtex-option ${
                                                revealCorrect ? "correct" : ""
                                            } ${revealWrong ? "wrong" : ""}`}
                                            onClick={() =>
                                                onAnswer(
                                                    question.id,
                                                    optionIndex,
                                                )
                                            }
                                            disabled={
                                                !checksComplete || answered
                                            }
                                            aria-pressed={chosen}
                                        >
                                            <span
                                                className="tcmtex-option-key"
                                                aria-hidden="true"
                                            >
                                                {String.fromCharCode(
                                                    65 + optionIndex,
                                                )}
                                            </span>
                                            <span className="tcmtex-option-text">
                                                {option}
                                            </span>
                                            {revealCorrect && (
                                                <span
                                                    className="tcmtex-option-mark"
                                                    aria-hidden="true"
                                                >
                                                    ✓
                                                </span>
                                            )}
                                            {revealWrong && (
                                                <span
                                                    className="tcmtex-option-mark"
                                                    aria-hidden="true"
                                                >
                                                    ×
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            {answered && (
                                <div
                                    className={`tcmtex-feedback ${
                                        isCorrect ? "ok" : "bad"
                                    }`}
                                    role="status"
                                    aria-live="polite"
                                >
                                    <b>{isCorrect ? "回答正确" : "需要复习"}</b>
                                    <span>{question.explanation}</span>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            {!checksComplete && (
                <div className="tcmtex-lock-note">完成安全核对后解锁小测</div>
            )}
        </section>
    );
}

/* ---------------- 主组件 ---------------- */

export default function TechniqueExplorerGame() {
    const { subject, progress, update } = useStudy();
    const navigate = useNavigate();
    const [phase, setPhase] = useState<Phase>("intro");
    const [activeId, setActiveId] = useState<TechniqueId>(DEFAULT_TECHNIQUE_ID);
    const [checks, setChecks] = useState<CheckState>({});
    const [answers, setAnswers] = useState<AnswerMap>({});
    const [result, setResult] = useState<RunResult | null>(null);
    const startedAtRef = useRef(0);
    const recordedRef = useRef(false);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const quizRef = useRef<HTMLDivElement | null>(null);

    const activeTechnique = useMemo(
        () =>
            TECHNIQUES.find((technique) => technique.id === activeId) ??
            TECHNIQUES[0],
        [activeId],
    );
    const activeIndex =
        TECHNIQUES.findIndex(
            (technique) => technique.id === activeTechnique.id,
        ) + 1;
    const activeStats = useMemo(
        () => techniqueStats(activeTechnique, checks, answers),
        [activeTechnique, checks, answers],
    );
    const run = useMemo(
        () => runStats(TECHNIQUES, checks, answers),
        [checks, answers],
    );
    const nextId = useMemo(
        () => nextTechniqueId(TECHNIQUES, checks, answers, activeId),
        [activeId, answers, checks],
    );

    const exit = useCallback(() => {
        void navigate({
            to: "/study/$subjectId/$section",
            params: { subjectId: subject.id, section: "games" },
            search: {},
        });
    }, [navigate, subject.id]);

    const start = useCallback(() => {
        recordedRef.current = false;
        startedAtRef.current = Date.now();
        setChecks({});
        setAnswers({});
        setResult(null);
        setActiveId(DEFAULT_TECHNIQUE_ID);
        setPhase("explore");
        scrollToTop();
    }, []);

    const selectTechnique = useCallback((id: TechniqueId) => {
        setActiveId(id);
        window.requestAnimationFrame(() => {
            const panel = panelRef.current;
            if (!panel) return;
            if (panel.getBoundingClientRect().top >= 0) return;
            panel.scrollIntoView({
                behavior: prefersReducedMotion() ? "auto" : "smooth",
                block: "start",
            });
        });
    }, []);

    function goToQuiz() {
        quizRef.current?.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "start",
        });
    }

    function handleToggleCheck(checkId: string) {
        setChecks((current) => toggleCheck(current, activeId, checkId));
    }

    function handleAnswer(questionId: string, optionIndex: number) {
        if (!activeStats.checksComplete) return;
        const question = activeTechnique.quiz.find(
            (item) => item.id === questionId,
        );
        if (
            !question ||
            optionIndex < 0 ||
            optionIndex >= question.options.length
        ) {
            return;
        }
        setAnswers((current) => {
            if (current[questionId] !== undefined) return current;
            return { ...current, [questionId]: optionIndex };
        });
    }

    const finish = useCallback(() => {
        if (recordedRef.current) return;
        const stats = runStats(TECHNIQUES, checks, answers);
        if (!stats.allComplete) {
            const next = firstIncompleteId(TECHNIQUES, checks, answers);
            if (next) setActiveId(next);
            toast("请先完成全部 7 项技术的安全核对与随堂小测");
            return;
        }

        recordedRef.current = true;
        const scored = scoreRun(stats.correct, stats.total);
        const durationMs = Math.max(
            1,
            Date.now() - (startedAtRef.current || Date.now()),
        );
        const outcome = recordGame(progress, GAME_ID, {
            score: scored.score,
            stars: scored.stars,
            correct: stats.correct,
            total: stats.total,
            durationMs,
            completed: true,
        });
        update(() => outcome.progress);

        const details: ResultDetail[] = TECHNIQUES.map((technique) => {
            const itemStats = techniqueStats(technique, checks, answers);
            const perfect = itemStats.correct === itemStats.total;
            return {
                title: `${technique.name} · 安全核对与随堂小测`,
                ok: perfect,
                note: perfect
                    ? `答对 ${itemStats.correct}/${itemStats.total} 题 · 安全核对 ${itemStats.checksDone}/${itemStats.checksTotal} 项`
                    : `答对 ${itemStats.correct}/${itemStats.total} 题 · 建议复习：${technique.keySafety}`,
            };
        });

        setResult({
            outcome,
            score: scored.score,
            stars: scored.stars,
            correct: stats.correct,
            total: stats.total,
            details,
        });
        setPhase("result");
        scrollToTop();
        if (outcome.unlocked.length) {
            toast(
                `解锁徽章：${outcome.unlocked
                    .map((badge) => badge.name)
                    .join("、")}`,
            );
        }
    }, [answers, checks, progress, update]);

    if (phase === "intro") {
        return (
            <div className="tcmtex tcmtex-intro" style={GAME_STYLE}>
                <div className="tcmtex-intro-card">
                    <span className="tcmtex-kicker">
                        中医护理技术探索 · 安全核对
                    </span>
                    <h1>护理技术馆</h1>
                    <p className="tcmtex-intro-lead">
                        7
                        项常用中医护理技术，从定义、禁忌到不良反应处置，边看边核对，再用随堂小测检验安全要点。
                    </p>
                    <div
                        className="tcmtex-intro-grid"
                        role="list"
                        aria-label="涵盖的中医护理技术"
                    >
                        {TECHNIQUES.map((technique) => (
                            <div
                                className="tcmtex-intro-item"
                                key={technique.id}
                                role="listitem"
                                style={accentStyle(technique)}
                            >
                                <span className="tcmtex-intro-icon">
                                    <TechniqueIcon id={technique.id} />
                                </span>
                                <span>{technique.name}</span>
                            </div>
                        ))}
                    </div>
                    <ul className="tcmtex-intro-rules">
                        <li>
                            逐项阅读教学内容，完成 4
                            项「安全核对」后解锁该技术随堂小测。
                        </li>
                        <li>
                            每项技术 2
                            道单选题，选择后立即显示对错与解析，作答后不可更改。
                        </li>
                        <li>
                            完成全部 7 项技术后结算；14 道题全部答对得 3
                            星，正确率 ≥80% / ≥60% 分别得 2 / 1 星。
                        </li>
                        <li>
                            本游戏为教学演示，不替代临床规范、医嘱与带教；操作须由培训合格人员在专业监督下进行。
                        </li>
                    </ul>
                    <button
                        type="button"
                        className="tcmtex-btn primary lg"
                        onClick={start}
                    >
                        开始探索 →
                    </button>
                    <p className="tcmtex-intro-note">{TECHNIQUE_DISCLAIMER}</p>
                </div>
            </div>
        );
    }

    if (phase === "result" && result) {
        return (
            <div className="tcmtex tcmtex-result" style={GAME_STYLE}>
                <ResultPanel
                    title="护理技术馆 · 安全核对"
                    subtitle={resultSubtitle(result)}
                    score={result.score}
                    stars={result.stars}
                    xpGained={result.outcome.xpGained}
                    isBest={result.outcome.isBest}
                    unlocked={result.outcome.unlocked}
                    details={result.details}
                    unit="题"
                    correct={result.correct}
                    total={result.total}
                    gameId={GAME_ID}
                    onRetry={start}
                    onExit={exit}
                />
            </div>
        );
    }

    return (
        <div
            className="tcmtex tcmtex-explore"
            style={accentStyle(activeTechnique)}
        >
            <div className="tcmtex-shell">
                <div className="game-topbar tcmtex-topbar">
                    <button
                        type="button"
                        className="g-back"
                        onClick={exit}
                        aria-label="返回实战列表"
                    >
                        ←
                    </button>
                    <div className="game-topbar-copy">
                        <b>护理技术馆</b>
                        <span>
                            中医护理技术探索 · 安全核对 · 已完成 {run.completed}
                            /{TECHNIQUES.length} 项
                        </span>
                    </div>
                    {run.allComplete && (
                        <button
                            type="button"
                            className="tcmtex-btn primary sm"
                            onClick={finish}
                        >
                            查看结算
                        </button>
                    )}
                </div>

                <div
                    className="tcmtex-progress"
                    role="progressbar"
                    aria-label="探索进度"
                    aria-valuemin={0}
                    aria-valuemax={TECHNIQUES.length}
                    aria-valuenow={run.completed}
                >
                    <i
                        style={{
                            width: `${(run.completed / TECHNIQUES.length) * 100}%`,
                        }}
                    />
                </div>

                <nav className="tcmtex-tabs" aria-label="选择中医护理技术">
                    {TECHNIQUES.map((technique) => {
                        const stats = techniqueStats(
                            technique,
                            checks,
                            answers,
                        );
                        const active = technique.id === activeId;
                        let status = `${stats.checksDone}/${stats.checksTotal} 核对`;
                        if (stats.complete) {
                            status = "已完成";
                        } else if (stats.checksComplete) {
                            status = `小测 ${stats.answered}/${stats.total}`;
                        }
                        return (
                            <button
                                key={technique.id}
                                type="button"
                                className={`tcmtex-tab ${
                                    active ? "on" : ""
                                } ${stats.complete ? "done" : ""}`}
                                onClick={() => selectTechnique(technique.id)}
                                aria-pressed={active}
                                aria-label={`${technique.name}，${status}`}
                                style={accentStyle(technique)}
                            >
                                <span
                                    className="tcmtex-tab-icon"
                                    aria-hidden="true"
                                >
                                    <TechniqueIcon id={technique.id} />
                                </span>
                                <span className="tcmtex-tab-copy">
                                    <b>{technique.name}</b>
                                    <small>{status}</small>
                                </span>
                                {stats.complete && (
                                    <span
                                        className="tcmtex-tab-check"
                                        aria-hidden="true"
                                    >
                                        ✓
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </nav>

                <div className="tcmtex-panel" ref={panelRef}>
                    <section className="tcmtex-hero">
                        <div className="tcmtex-hero-visual">
                            <TechniqueVisual technique={activeTechnique} />
                        </div>
                        <div className="tcmtex-hero-copy">
                            <span className="tcmtex-kicker">
                                中医护理技术 · {activeIndex}/{TECHNIQUES.length}
                            </span>
                            <h1>{activeTechnique.name}</h1>
                            <p className="tcmtex-tagline">
                                {activeTechnique.tagline}
                            </p>
                            <div className="tcmtex-tags">
                                {activeTechnique.riskTags.map((tag) => (
                                    <span key={tag}>{tag}</span>
                                ))}
                            </div>
                            <div className="tcmtex-keysafety">
                                <span className="tcmtex-keysafety-label">
                                    关键安全提示
                                </span>
                                <p>{activeTechnique.keySafety}</p>
                            </div>
                        </div>
                    </section>

                    <ChecklistCard
                        technique={activeTechnique}
                        checks={checks}
                        onToggle={handleToggleCheck}
                        onGoQuiz={goToQuiz}
                    />

                    <div className="tcmtex-layout">
                        <div className="tcmtex-content">
                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            01 · 概念
                                        </span>
                                        <h2>定义与原理</h2>
                                    </div>
                                </div>
                                <p className="tcmtex-para">
                                    {activeTechnique.definition}
                                </p>
                                <p className="tcmtex-note">
                                    {activeTechnique.definitionNote}
                                </p>
                            </section>

                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            02 · 适用
                                        </span>
                                        <h2>常见适应证</h2>
                                    </div>
                                </div>
                                <ul className="tcmtex-list">
                                    {activeTechnique.indications.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                            </section>

                            <section className="tcmtex-card tcmtex-section tcmtex-section-danger">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            03 · 安全红线
                                        </span>
                                        <h2>禁忌证</h2>
                                    </div>
                                    <span className="tcmtex-badge-danger">
                                        必查
                                    </span>
                                </div>
                                <ul className="tcmtex-list tcmtex-list-warn">
                                    {activeTechnique.contraindications.map(
                                        (item) => (
                                            <li key={item}>{item}</li>
                                        ),
                                    )}
                                </ul>
                            </section>

                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            04 · 准备
                                        </span>
                                        <h2>护理准备</h2>
                                    </div>
                                </div>
                                <ol className="tcmtex-steps">
                                    {activeTechnique.preparation.map(
                                        (item, index) => (
                                            <li key={item}>
                                                <span
                                                    className="tcmtex-step-num"
                                                    aria-hidden="true"
                                                >
                                                    {String(index + 1).padStart(
                                                        2,
                                                        "0",
                                                    )}
                                                </span>
                                                <p>{item}</p>
                                            </li>
                                        ),
                                    )}
                                </ol>
                            </section>

                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            05 · 实施
                                        </span>
                                        <h2>操作要点与注意事项</h2>
                                    </div>
                                </div>
                                <ul className="tcmtex-list">
                                    {activeTechnique.operation.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                                <p className="tcmtex-note tcmtex-note-warn">
                                    <b>教学参考与专业监督</b>
                                    {activeTechnique.operationNote}
                                </p>
                            </section>

                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            06 · 观察
                                        </span>
                                        <h2>操作后观察</h2>
                                    </div>
                                </div>
                                <ul className="tcmtex-list">
                                    {activeTechnique.aftercare.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                            </section>

                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            07 · 应急
                                        </span>
                                        <h2>可能不良反应与处理</h2>
                                    </div>
                                </div>
                                <div className="tcmtex-adverse-list">
                                    {activeTechnique.adverse.map((item) => (
                                        <article
                                            className="tcmtex-adverse"
                                            key={item.name}
                                        >
                                            <h3>
                                                <span aria-hidden="true">
                                                    !
                                                </span>
                                                {item.name}
                                            </h3>
                                            <p>
                                                <b>识别</b>
                                                {item.signs}
                                            </p>
                                            <p>
                                                <b>处理</b>
                                                {item.action}
                                            </p>
                                        </article>
                                    ))}
                                </div>
                            </section>

                            <section className="tcmtex-card tcmtex-section">
                                <div className="tcmtex-card-head">
                                    <div>
                                        <span className="tcmtex-card-kicker">
                                            08 · 宣教
                                        </span>
                                        <h2>护理职责与健康宣教</h2>
                                    </div>
                                </div>
                                <ul className="tcmtex-list">
                                    {activeTechnique.education.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                            </section>

                            <p className="tcmtex-disclaimer">
                                {TECHNIQUE_DISCLAIMER}
                            </p>
                        </div>

                        <aside
                            className="tcmtex-rail"
                            aria-label="随堂小测与下一步"
                        >
                            <div className="tcmtex-quiz-anchor" ref={quizRef}>
                                <QuizCard
                                    technique={activeTechnique}
                                    checksComplete={activeStats.checksComplete}
                                    answers={answers}
                                    onAnswer={handleAnswer}
                                />
                            </div>

                            {activeStats.complete ? (
                                <div className="tcmtex-next">
                                    {nextId ? (
                                        <>
                                            <p>
                                                本项技术已完成，继续下一项探索。
                                            </p>
                                            <button
                                                type="button"
                                                className="tcmtex-btn primary lg"
                                                onClick={() =>
                                                    selectTechnique(nextId)
                                                }
                                            >
                                                下一项：
                                                {
                                                    TECHNIQUES.find(
                                                        (item) =>
                                                            item.id === nextId,
                                                    )?.name
                                                }{" "}
                                                →
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <p>
                                                7
                                                项技术全部完成，安全核对与小测均已提交。
                                            </p>
                                            <button
                                                type="button"
                                                className="tcmtex-btn primary lg"
                                                onClick={finish}
                                            >
                                                查看结算 →
                                            </button>
                                        </>
                                    )}
                                </div>
                            ) : (
                                <div className="tcmtex-rail-hint">
                                    <b>完成本项：</b>安全核对{" "}
                                    {activeStats.checksDone}/
                                    {activeStats.checksTotal} · 小测{" "}
                                    {activeStats.answered}/{activeStats.total}
                                </div>
                            )}
                        </aside>
                    </div>
                </div>
            </div>
        </div>
    );
}
