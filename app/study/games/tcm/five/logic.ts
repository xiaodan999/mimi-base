/**
 * 《五行生克》的纯逻辑：五行元数据、两条生克循环、排序校验、
 * 情境速答题库与整局计分。
 *
 * 不依赖 React / DOM，可以直接跑 bun test。
 */

import { clamp, starLadder } from "../../../lib";

/* ---------------- 五行基础 ---------------- */

export type ElementId = "wood" | "fire" | "earth" | "metal" | "water";

export type ElementMeta = {
    id: ElementId;
    label: string;
    /** 对应五脏（五行归类） */
    organ: string;
    /** 五行特性，例如「木曰曲直」 */
    nature: string;
    /** 视觉主色 */
    color: string;
};

export const ELEMENT_META: Record<ElementId, ElementMeta> = {
    wood: {
        id: "wood",
        label: "木",
        organ: "肝",
        nature: "曲直 · 生发",
        color: "#34d399",
    },
    fire: {
        id: "fire",
        label: "火",
        organ: "心",
        nature: "炎上 · 温热",
        color: "#fb7185",
    },
    earth: {
        id: "earth",
        label: "土",
        organ: "脾",
        nature: "稼穑 · 承载",
        color: "#fbbf24",
    },
    metal: {
        id: "metal",
        label: "金",
        organ: "肺",
        nature: "从革 · 肃降",
        color: "#d6e2f0",
    },
    water: {
        id: "water",
        label: "水",
        organ: "肾",
        nature: "润下 · 闭藏",
        color: "#60a5fa",
    },
};

const ELEMENT_IDS: readonly ElementId[] = [
    "wood",
    "fire",
    "earth",
    "metal",
    "water",
];

/** 按「木火土金水」的固定顺序展示五行牌 */
export const ELEMENTS: readonly ElementMeta[] = ELEMENT_IDS.map(
    (id) => ELEMENT_META[id],
);

export function isElementId(value: string): value is ElementId {
    return (ELEMENT_IDS as readonly string[]).includes(value);
}

/** 相生次序：木→火→土→金→水→木 */
export const GENERATE_CYCLE: readonly ElementId[] = [
    "wood",
    "fire",
    "earth",
    "metal",
    "water",
];

/** 相克次序：木→土→水→火→金→木 */
export const OVERCOME_CYCLE: readonly ElementId[] = [
    "wood",
    "earth",
    "water",
    "fire",
    "metal",
];

export type CycleKind = "generate" | "overcome";

export function cycleFor(kind: CycleKind): readonly ElementId[] {
    return kind === "generate" ? GENERATE_CYCLE : OVERCOME_CYCLE;
}

export function cycleVerb(kind: CycleKind): "生" | "克" {
    return kind === "generate" ? "生" : "克";
}

export function cycleTitle(kind: CycleKind): string {
    return kind === "generate" ? "相生" : "相克";
}

/**
 * 循环里的下一行。传入的元素必在循环里；找不到时从第一行重新开始。
 */
export function nextInCycle(
    cycle: readonly ElementId[],
    id: ElementId,
): ElementId {
    const index = cycle.indexOf(id);
    return cycle[(index + 1) % cycle.length];
}

export function generates(from: ElementId, to: ElementId): boolean {
    return nextInCycle(GENERATE_CYCLE, from) === to;
}

export function overcomes(from: ElementId, to: ElementId): boolean {
    return nextInCycle(OVERCOME_CYCLE, from) === to;
}

/** 两行之间属于「相生」还是「相克」；非相邻关系返回 null */
export function relationBetween(
    from: ElementId,
    to: ElementId,
): "相生" | "相克" | null {
    if (generates(from, to)) return "相生";
    if (overcomes(from, to)) return "相克";
    return null;
}

export function expectedAt(
    cycle: readonly ElementId[],
    slotIndex: number,
): ElementId | undefined {
    return cycle[slotIndex];
}

export function isCorrectSlot(
    cycle: readonly ElementId[],
    slotIndex: number,
    id: ElementId,
): boolean {
    return cycle[slotIndex] === id;
}

export function orderMatches(
    cycle: readonly ElementId[],
    order: readonly (ElementId | null | undefined)[],
): boolean {
    return (
        order.length === cycle.length &&
        cycle.every((id, index) => order[index] === id)
    );
}

/* ---------------- 教学文案 ---------------- */

export function relationLine(
    kind: CycleKind,
    from: ElementId,
    to: ElementId,
): string {
    return `${ELEMENT_META[from].label}${cycleVerb(kind)}${ELEMENT_META[to].label}`;
}

export function cycleSummary(kind: CycleKind): string {
    const cycle = cycleFor(kind);
    return cycle
        .map((id, index) =>
            relationLine(kind, id, cycle[(index + 1) % cycle.length]),
        )
        .join("、");
}

/** 提示：给出下一个空位该放的五行及理由 */
export function nextHint(kind: CycleKind, placedCount: number): string {
    const cycle = cycleFor(kind);
    const count = clamp(Math.floor(placedCount), 0, cycle.length);
    const title = cycleTitle(kind);
    if (count >= cycle.length) {
        return `五个位置都排好了：${cycleSummary(kind)}。`;
    }
    if (count === 0) {
        return `第 1 位是起点，放「木」：${title}环从「木」开始，顺时针排一圈。`;
    }
    const prev = cycle[count - 1];
    const next = cycle[count];
    const prevLabel = ELEMENT_META[prev].label;
    const nextLabel = ELEMENT_META[next].label;
    const note =
        kind === "generate"
            ? `${nextLabel}为${prevLabel}之子`
            : `${nextLabel}为${prevLabel}之所胜`;
    return `第 ${count + 1} 位：${relationLine(kind, prev, next)}，所以放「${nextLabel}」（${note}）。`;
}

export function placementSuccess(kind: CycleKind, slotIndex: number): string {
    const cycle = cycleFor(kind);
    const id = cycle[slotIndex];
    if (!id) return "";
    const label = ELEMENT_META[id].label;
    if (slotIndex === 0) {
        return `「${label}」落在起点，${cycleTitle(kind)}环开始。`;
    }
    const prev = cycle[slotIndex - 1];
    const prevLabel = ELEMENT_META[prev].label;
    const note =
        kind === "generate"
            ? `${label}为${prevLabel}之子`
            : `${label}为${prevLabel}之所胜`;
    return `${relationLine(kind, prev, id)}，就位（${note}）。`;
}

export function placementError(
    kind: CycleKind,
    slotIndex: number,
    picked: ElementId,
): string {
    const cycle = cycleFor(kind);
    const expected = cycle[slotIndex];
    if (!expected) return "这个位置不存在。";
    const pickedLabel = ELEMENT_META[picked].label;
    const expectedLabel = ELEMENT_META[expected].label;
    if (slotIndex === 0) {
        return `第 1 位是${cycleTitle(kind)}环的起点，应放「${expectedLabel}」；「${pickedLabel}」接不上，已退回牌堆。`;
    }
    const prev = cycle[slotIndex - 1];
    return `第 ${slotIndex + 1} 位应是「${expectedLabel}」：${relationLine(kind, prev, expected)}。放「${pickedLabel}」接不上，已退回牌堆。`;
}

/* ---------------- 关系速答题库 ---------------- */

export type QuizKind = "single" | "judge";

export type QuizTag = "相生" | "相克" | "所胜" | "相乘" | "相侮" | "辨析";

export type QuizQuestion = {
    id: string;
    kind: QuizKind;
    tag: QuizTag;
    stem: string;
    options: readonly string[];
    /** 正确选项下标 */
    answer: number;
    explanation: string;
};

export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
    {
        id: "five-q1",
        kind: "single",
        tag: "相生",
        stem: "五行相生的正确次序是？",
        options: [
            "木 → 土 → 水 → 火 → 金 → 木",
            "木 → 火 → 土 → 金 → 水 → 木",
            "木 → 金 → 火 → 水 → 土 → 木",
            "木 → 水 → 金 → 土 → 火 → 木",
        ],
        answer: 1,
        explanation:
            "相生次序为木生火、火生土、土生金、金生水、水生木，循环无端。A 项是相克次序（木克土、土克水、水克火、火克金、金克木）。",
    },
    {
        id: "five-q2",
        kind: "single",
        tag: "相生",
        stem: "肝属木，心属火。按五行学说，肝与心之间的资生关系属于？",
        options: ["火生木", "木生火", "木克火", "火克木"],
        answer: 1,
        explanation:
            "木生火，属相生关系。肝木藏血以济心火；生我者为母，我生者为子，故肝为心之母、心为肝之子。",
    },
    {
        id: "five-q3",
        kind: "single",
        tag: "相克",
        stem: "下列哪一组属于五行相克关系？",
        options: ["木与火", "火与土", "木与土", "金与水"],
        answer: 2,
        explanation:
            "相克次序为木克土、土克水、水克火、火克金、金克木，故木与土相克。木与火、火与土、金与水均为相生关系。",
    },
    {
        id: "five-q4",
        kind: "single",
        tag: "所胜",
        stem: "以火为例，火之所胜是？",
        options: ["木", "土", "金", "水"],
        answer: 2,
        explanation:
            "我克者为所胜。火克金，故金为火之所胜；水克火，故水为火之所不胜。记住：所胜=我克，所不胜=克我。",
    },
    {
        id: "five-q5",
        kind: "single",
        tag: "相乘",
        stem: "患者情志抑郁，肝气横逆犯脾，出现胁肋胀痛、腹胀、便溏。按五行学说，属于？",
        options: ["土乘木", "木侮金", "木乘土", "金侮木"],
        answer: 2,
        explanation:
            "肝属木，脾属土，正常为木克土。肝气太过，对脾土克制超过常度，称为相乘（顺克太过），即木乘土，临床常见肝郁脾虚。",
    },
    {
        id: "five-q6",
        kind: "single",
        tag: "相侮",
        stem: "患者肝火亢盛，上逆犯肺，出现咳嗽气逆、胸胁灼痛、急躁易怒。按五行学说，属于？",
        options: ["木乘土", "火乘金", "金克木", "木侮金"],
        answer: 3,
        explanation:
            "肝属木、肺属金，正常为金克木。肝火偏亢反而上逆犯肺，是对所不胜的反向克制，称为相侮（反克），即木侮金，又称木火刑金。",
    },
    {
        id: "five-q7",
        kind: "judge",
        tag: "辨析",
        stem: "相侮是反向克制，其传变方向与相克次序相反。",
        options: ["正确", "错误"],
        answer: 0,
        explanation:
            "正确。相乘是顺克太过，方向与相克次序一致（如木乘土）；相侮是反克，方向与相克次序相反（如木侮金）。",
    },
    {
        id: "five-q8",
        kind: "judge",
        tag: "辨析",
        stem: "相乘就是相生太过，相侮就是相克太过。",
        options: ["正确", "错误"],
        answer: 1,
        explanation:
            "错误。相乘是某一行对其所胜一行的克制太过（顺克太过），相侮是某一行对其所不胜一行的反向克制（反克）；二者都属于相克关系异常，并非相生太过。",
    },
];

/* ---------------- 计分 ---------------- */

export const CYCLE_LENGTH = 5;
/** 相生环、相克环各占 30 分，速答占 40 分 */
export const CYCLE_POINTS = 30;
export const QUIZ_POINTS = 40;
/** 每在循环里放错一次扣 5 分，最多扣到该环 0 分 */
export const CYCLE_MISTAKE_PENALTY = 5;
/** 两段循环（各算一项）+ 全部速答题 */
export const FIVE_CLEAN_TOTAL = 2 + QUIZ_QUESTIONS.length;

export type FiveScore = {
    score: number;
    stars: 0 | 1 | 2 | 3;
};

export type FiveScoreInput = {
    generateMistakes: number;
    overcomeMistakes: number;
    quizCorrect: number;
    quizTotal?: number;
    completed: boolean;
};

export function cyclePoints(mistakes: number): number {
    const safe = Math.max(0, Math.floor(mistakes));
    return clamp(CYCLE_POINTS - safe * CYCLE_MISTAKE_PENALTY, 0, CYCLE_POINTS);
}

export function scoreFiveRun(input: FiveScoreInput): FiveScore {
    if (!input.completed) return { score: 0, stars: 0 };

    const quizTotal = Math.max(
        1,
        Math.floor(input.quizTotal ?? QUIZ_QUESTIONS.length),
    );
    const quizCorrect = clamp(Math.floor(input.quizCorrect), 0, quizTotal);
    const quizPoints = Math.round((quizCorrect / quizTotal) * QUIZ_POINTS);
    const score = Math.round(
        clamp(
            cyclePoints(input.generateMistakes) +
                cyclePoints(input.overcomeMistakes) +
                quizPoints,
            0,
            100,
        ),
    );

    const stars = starLadder([
        { ok: score >= 90 && quizCorrect >= quizTotal - 1, stars: 3 },
        { ok: score >= 75, stars: 2 },
        { ok: score >= 50, stars: 1 },
    ]);

    return { score, stars };
}
