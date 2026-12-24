/**
 * 《中医护理技术探索》的纯逻辑：安全核对、题目判定、进度与计分。
 * 不依赖 React，可直接用 bun test 覆盖。
 */

import { clamp, type StarCount, starLadder } from "../../../lib";
import type { Technique, TechniqueId } from "./data";

/** 每项技术已勾选的安全核对项 id */
export type CheckState = Partial<Record<TechniqueId, string[]>>;

/** 题目 id -> 所选选项下标（0 起）；未作答的题不写入 */
export type AnswerMap = Record<string, number>;

export type TechniqueStats = {
    checksDone: number;
    checksTotal: number;
    checksComplete: boolean;
    answered: number;
    correct: number;
    total: number;
    quizComplete: boolean;
    /** 安全核对全部完成且所有小测题都已作答 */
    complete: boolean;
};

export type RunStats = {
    completed: number;
    count: number;
    correct: number;
    total: number;
    answered: number;
    allComplete: boolean;
};

export type RunScore = {
    score: number;
    stars: StarCount;
};

export function checkedIds(
    state: CheckState,
    techniqueId: TechniqueId,
): string[] {
    return state[techniqueId] ?? [];
}

export function isChecked(
    state: CheckState,
    techniqueId: TechniqueId,
    checkId: string,
): boolean {
    return checkedIds(state, techniqueId).includes(checkId);
}

/** 切换某一项安全核对的勾选状态，返回新对象，不修改入参。 */
export function toggleCheck(
    state: CheckState,
    techniqueId: TechniqueId,
    checkId: string,
): CheckState {
    const current = checkedIds(state, techniqueId);
    const next = current.includes(checkId)
        ? current.filter((id) => id !== checkId)
        : [...current, checkId];
    return { ...state, [techniqueId]: next };
}

export function techniqueStats(
    technique: Technique,
    checks: CheckState,
    answers: AnswerMap,
): TechniqueStats {
    const checked = new Set(checkedIds(checks, technique.id));
    const checksDone = technique.safetyChecks.filter((item) =>
        checked.has(item.id),
    ).length;
    const checksTotal = technique.safetyChecks.length;
    const checksComplete = checksDone === checksTotal;

    let answered = 0;
    let correct = 0;
    for (const question of technique.quiz) {
        const answer = answers[question.id];
        if (answer === undefined) continue;
        answered += 1;
        if (answer === question.answer) correct += 1;
    }

    const total = technique.quiz.length;
    const quizComplete = answered === total;

    return {
        checksDone,
        checksTotal,
        checksComplete,
        answered,
        correct,
        total,
        quizComplete,
        complete: checksComplete && quizComplete,
    };
}

export function isTechniqueComplete(
    technique: Technique,
    checks: CheckState,
    answers: AnswerMap,
): boolean {
    return techniqueStats(technique, checks, answers).complete;
}

export function runStats(
    techniques: readonly Technique[],
    checks: CheckState,
    answers: AnswerMap,
): RunStats {
    let completed = 0;
    let correct = 0;
    let total = 0;
    let answered = 0;

    for (const technique of techniques) {
        const stats = techniqueStats(technique, checks, answers);
        if (stats.complete) completed += 1;
        correct += stats.correct;
        total += stats.total;
        answered += stats.answered;
    }

    return {
        completed,
        count: techniques.length,
        correct,
        total,
        answered,
        allComplete: techniques.length > 0 && completed === techniques.length,
    };
}

/**
 * 百分制得分与星级：全部答对 3 星，正确率 ≥80% 2 星，≥60% 1 星。
 * 入参越界时自动夹紧，便于测试与防御异常输入。
 */
export function scoreRun(correct: number, total: number): RunScore {
    const safeTotal = Math.max(0, Math.round(total));
    if (safeTotal === 0) return { score: 0, stars: 0 };

    const safeCorrect = clamp(Math.round(correct), 0, safeTotal);
    const ratio = safeCorrect / safeTotal;
    const score = Math.round(ratio * 100);
    const stars = starLadder([
        { ok: safeCorrect === safeTotal, stars: 3 },
        { ok: ratio >= 0.8, stars: 2 },
        { ok: ratio >= 0.6, stars: 1 },
    ]);

    return { score, stars };
}

export function firstIncompleteId(
    techniques: readonly Technique[],
    checks: CheckState,
    answers: AnswerMap,
): TechniqueId | null {
    for (const technique of techniques) {
        if (!isTechniqueComplete(technique, checks, answers)) {
            return technique.id;
        }
    }
    return null;
}

/**
 * 当前技术之后下一个未完成的技术（循环查找）；全部完成返回 null。
 * 用于「下一项技术」与完成后的自动跳转。
 */
export function nextTechniqueId(
    techniques: readonly Technique[],
    checks: CheckState,
    answers: AnswerMap,
    currentId: TechniqueId,
): TechniqueId | null {
    if (!techniques.length) return null;

    const currentIndex = techniques.findIndex(
        (technique) => technique.id === currentId,
    );
    const start = currentIndex < 0 ? -1 : currentIndex;

    for (let offset = 1; offset <= techniques.length; offset += 1) {
        const index = (start + offset + techniques.length) % techniques.length;
        const candidate = techniques[index];
        if (!isTechniqueComplete(candidate, checks, answers)) {
            return candidate.id;
        }
    }
    return null;
}
