/**
 * 《辨证模拟》的纯计分与答题反馈逻辑。
 *
 * 每个病例 100 分：证型 60 分 + 护则 40 分；8 例共 16 项。
 * 3 星要求全部正确；≥80 分 2 星；≥50 分 1 星。
 * 不依赖 React / DOM，可以直接跑 bun test。
 */

import { type StarCount, starLadder } from "../../../lib";

export const PATTERN_POINTS = 60;
export const NURSING_POINTS = 40;
export const CASE_POINTS = PATTERN_POINTS + NURSING_POINTS;

/** 至少圈选多少个症状才允许提交（只用于练习抓主症，不计分） */
export const MIN_SYMPTOM_SELECTION = 2;

export type GradableCase = {
    id: string;
    correctPattern: string;
    correctNursing: string;
};

export type CaseVerdict = {
    caseId: string;
    patternOk: boolean;
    nursingOk: boolean;
    /** 本题得分：证型 60 + 护则 40 */
    points: number;
};

export function gradeCase(
    item: GradableCase,
    patternId: string | null,
    nursingId: string | null,
): CaseVerdict {
    const patternOk = patternId === item.correctPattern;
    const nursingOk = nursingId === item.correctNursing;
    return {
        caseId: item.id,
        patternOk,
        nursingOk,
        points:
            (patternOk ? PATTERN_POINTS : 0) + (nursingOk ? NURSING_POINTS : 0),
    };
}

export type SyndromeScore = {
    /** 百分制总分 */
    score: number;
    stars: StarCount;
    patternCorrect: number;
    nursingCorrect: number;
    correctItems: number;
    totalItems: number;
    perfect: boolean;
};

export function scoreSyndromeRun(
    verdicts: readonly CaseVerdict[],
): SyndromeScore {
    const totalCases = verdicts.length;
    if (!totalCases) {
        return {
            score: 0,
            stars: 0,
            patternCorrect: 0,
            nursingCorrect: 0,
            correctItems: 0,
            totalItems: 0,
            perfect: false,
        };
    }

    const patternCorrect = verdicts.filter((item) => item.patternOk).length;
    const nursingCorrect = verdicts.filter((item) => item.nursingOk).length;
    const earned = verdicts.reduce((sum, item) => sum + item.points, 0);
    const max = totalCases * CASE_POINTS;
    const score = Math.round((earned / max) * 100);
    const totalItems = totalCases * 2;
    const correctItems = patternCorrect + nursingCorrect;
    const perfect = correctItems === totalItems;

    const stars = starLadder([
        { ok: perfect, stars: 3 },
        { ok: score >= 80, stars: 2 },
        { ok: score >= 50, stars: 1 },
    ]);

    return {
        score,
        stars,
        patternCorrect,
        nursingCorrect,
        correctItems,
        totalItems,
        perfect,
    };
}

/** 从选项列表里取标签；找不到时回落为 id，便于结算文案。 */
export function optionLabel(
    options: readonly { id: string; label: string }[],
    id: string | null,
): string {
    if (!id) return "未作答";
    return options.find((option) => option.id === id)?.label ?? id;
}

export type SymptomFeedback = {
    keyTotal: number;
    keyPicked: number;
    keyMissed: string[];
    pickedNonKey: number;
};

/** 圈选反馈：圈中/漏选的关键症状数，不计分。 */
export function symptomFeedback(
    symptoms: readonly { id: string; key: boolean }[],
    pickedIds: readonly string[],
): SymptomFeedback {
    const picked = new Set(pickedIds);
    const keySymptoms = symptoms.filter((item) => item.key);
    const keyPicked = keySymptoms.filter((item) => picked.has(item.id)).length;
    const keyMissed = keySymptoms
        .filter((item) => !picked.has(item.id))
        .map((item) => item.id);
    const pickedNonKey = symptoms.filter(
        (item) => !item.key && picked.has(item.id),
    ).length;
    return {
        keyTotal: keySymptoms.length,
        keyPicked,
        keyMissed,
        pickedNonKey,
    };
}

export type SubmitInput = {
    selectedSymptoms: readonly string[];
    patternId: string | null;
    nursingId: string | null;
    minSymptoms?: number;
};

/** 提交条件：至少圈选 minSymptoms 个症状，并选出证型与护则。 */
export function canSubmitAnswer(input: SubmitInput): boolean {
    const min = input.minSymptoms ?? MIN_SYMPTOM_SELECTION;
    return (
        input.selectedSymptoms.length >= min &&
        Boolean(input.patternId) &&
        Boolean(input.nursingId)
    );
}
