import { describe, expect, test } from "bun:test";

import {
    DEFAULT_TECHNIQUE_ID,
    GAME_ID,
    type Technique,
    TECHNIQUE_DISCLAIMER,
    TECHNIQUES,
} from "./data";
import {
    type AnswerMap,
    checkedIds,
    type CheckState,
    firstIncompleteId,
    isChecked,
    isTechniqueComplete,
    nextTechniqueId,
    runStats,
    scoreRun,
    techniqueStats,
    toggleCheck,
} from "./logic";

function checkAll(technique: Technique, state: CheckState = {}): CheckState {
    return {
        ...state,
        [technique.id]: technique.safetyChecks.map((item) => item.id),
    };
}

function answerAll(
    technique: Technique,
    answers: AnswerMap = {},
    correct = true,
): AnswerMap {
    const next = { ...answers };
    for (const question of technique.quiz) {
        next[question.id] = correct
            ? question.answer
            : (question.answer + 1) % question.options.length;
    }
    return next;
}

describe("technique data", () => {
    test("covers the required seven techniques in order", () => {
        expect(GAME_ID).toBe("tcm-techniques");
        expect(TECHNIQUES.map((item) => item.name)).toEqual([
            "艾灸",
            "拔罐",
            "刮痧",
            "穴位按摩",
            "耳穴压豆",
            "中药熏洗",
            "穴位贴敷",
        ]);
        expect(new Set(TECHNIQUES.map((item) => item.id)).size).toBe(7);
        expect(DEFAULT_TECHNIQUE_ID).toBe(TECHNIQUES[0].id);
        expect(TECHNIQUE_DISCLAIMER.length).toBeGreaterThan(40);
    });

    test("every technique has structured teaching content, 4 safety checks and 2 questions", () => {
        const questionIds = new Set<string>();
        for (const technique of TECHNIQUES) {
            expect(technique.definition.length).toBeGreaterThan(20);
            expect(technique.definitionNote.length).toBeGreaterThan(10);
            expect(technique.keySafety.length).toBeGreaterThan(10);
            expect(technique.indications.length).toBeGreaterThanOrEqual(3);
            expect(technique.contraindications.length).toBeGreaterThanOrEqual(
                4,
            );
            expect(technique.preparation.length).toBeGreaterThanOrEqual(4);
            expect(technique.operation.length).toBeGreaterThanOrEqual(4);
            expect(technique.operationNote.length).toBeGreaterThan(20);
            expect(technique.aftercare.length).toBeGreaterThanOrEqual(3);
            expect(technique.adverse.length).toBeGreaterThanOrEqual(3);
            expect(technique.education.length).toBeGreaterThanOrEqual(3);
            expect(technique.riskTags.length).toBeGreaterThanOrEqual(2);

            expect(technique.safetyChecks).toHaveLength(4);
            const checkIds = new Set(
                technique.safetyChecks.map((item) => item.id),
            );
            expect(checkIds.size).toBe(4);
            for (const item of technique.safetyChecks) {
                expect(item.title.length).toBeGreaterThan(4);
                expect(item.hint.length).toBeGreaterThan(8);
            }

            expect(technique.definitionNote).toContain("示意");
            expect(technique.operationNote).toContain("医嘱");
            expect(technique.operationNote).toContain("规范");
            expect(technique.operationNote).toContain("监督");

            const contra = technique.contraindications.join(" ");
            expect(contra).toContain("皮肤");
            expect(contra).toContain("孕妇");
            expect(contra).toContain("出血");
            expect(contra).toContain("过敏");
            expect(contra).toMatch(/糖尿病|感觉/);

            expect(technique.quiz.length).toBeGreaterThanOrEqual(2);
            expect(technique.quiz.length).toBeLessThanOrEqual(3);
            for (const question of technique.quiz) {
                expect(questionIds.has(question.id)).toBe(false);
                questionIds.add(question.id);
                expect(question.options.length).toBeGreaterThanOrEqual(3);
                expect(new Set(question.options).size).toBe(
                    question.options.length,
                );
                expect(question.answer).toBeGreaterThanOrEqual(0);
                expect(question.answer).toBeLessThan(question.options.length);
                expect(question.explanation.length).toBeGreaterThan(15);
            }
        }
    });

    test("correct answers are spread across option positions", () => {
        const answers = TECHNIQUES.flatMap((technique) =>
            technique.quiz.map((question) => question.answer),
        );
        expect(new Set(answers).size).toBeGreaterThanOrEqual(3);
    });
});

describe("safety checks", () => {
    const moxa = TECHNIQUES[0];

    test("toggleCheck adds and removes without mutating input", () => {
        const first = moxa.safetyChecks[0].id;
        const second = moxa.safetyChecks[1].id;
        const empty: CheckState = {};

        const withFirst = toggleCheck(empty, moxa.id, first);
        expect(empty).toEqual({});
        expect(isChecked(withFirst, moxa.id, first)).toBe(true);
        expect(checkedIds(withFirst, moxa.id)).toEqual([first]);

        const withBoth = toggleCheck(withFirst, moxa.id, second);
        expect(checkedIds(withBoth, moxa.id)).toEqual([first, second]);

        const removed = toggleCheck(withBoth, moxa.id, first);
        expect(checkedIds(removed, moxa.id)).toEqual([second]);
        expect(checkedIds(withBoth, moxa.id)).toEqual([first, second]);
    });

    test("toggleCheck is idempotent when toggled twice", () => {
        const id = moxa.safetyChecks[0].id;
        const once = toggleCheck({}, moxa.id, id);
        const twice = toggleCheck(once, moxa.id, id);
        expect(checkedIds(twice, moxa.id)).toEqual([]);
    });
});

describe("techniqueStats", () => {
    const moxa = TECHNIQUES[0];

    test("starts empty and incomplete", () => {
        const stats = techniqueStats(moxa, {}, {});
        expect(stats).toEqual({
            checksDone: 0,
            checksTotal: 4,
            checksComplete: false,
            answered: 0,
            correct: 0,
            total: 2,
            quizComplete: false,
            complete: false,
        });
    });

    test("checks alone do not complete the technique", () => {
        const checks = checkAll(moxa);
        const stats = techniqueStats(moxa, checks, {});
        expect(stats.checksComplete).toBe(true);
        expect(stats.quizComplete).toBe(false);
        expect(stats.complete).toBe(false);
        expect(isTechniqueComplete(moxa, checks, {})).toBe(false);
    });

    test("counts correct and wrong answers and completes when all done", () => {
        const checks = checkAll(moxa);
        const first = moxa.quiz[0];
        const second = moxa.quiz[1];
        const wrongIndex = (first.answer + 1) % first.options.length;
        const answers: AnswerMap = {
            [first.id]: wrongIndex,
            [second.id]: second.answer,
        };

        const stats = techniqueStats(moxa, checks, answers);
        expect(stats.answered).toBe(2);
        expect(stats.correct).toBe(1);
        expect(stats.quizComplete).toBe(true);
        expect(stats.complete).toBe(true);
        expect(isTechniqueComplete(moxa, checks, answers)).toBe(true);
    });

    test("accepts option index 0 as an answer", () => {
        const checks = checkAll(moxa);
        const question = moxa.quiz.find((item) => item.answer === 0);
        if (!question) {
            // 数据里不保证每题都有 0 号正确答案，这里直接构造 0 号作答。
            const first = moxa.quiz[0];
            const stats = techniqueStats(moxa, checks, { [first.id]: 0 });
            expect(stats.answered).toBe(1);
            expect(stats.correct).toBe(first.answer === 0 ? 1 : 0);
            return;
        }
        const stats = techniqueStats(moxa, checks, { [question.id]: 0 });
        expect(stats.answered).toBe(1);
        expect(stats.correct).toBe(1);
    });
});

describe("runStats", () => {
    test("empty run has all 14 questions and no completions", () => {
        const stats = runStats(TECHNIQUES, {}, {});
        expect(stats.count).toBe(7);
        expect(stats.completed).toBe(0);
        expect(stats.total).toBe(14);
        expect(stats.answered).toBe(0);
        expect(stats.correct).toBe(0);
        expect(stats.allComplete).toBe(false);
    });

    test("counts completed techniques and total correct answers", () => {
        let checks: CheckState = {};
        let answers: AnswerMap = {};
        for (const technique of TECHNIQUES) {
            checks = checkAll(technique, checks);
            answers = answerAll(technique, answers, true);
        }

        const stats = runStats(TECHNIQUES, checks, answers);
        expect(stats.completed).toBe(7);
        expect(stats.correct).toBe(14);
        expect(stats.answered).toBe(14);
        expect(stats.total).toBe(14);
        expect(stats.allComplete).toBe(true);
    });

    test("a wrong answer still completes but lowers correct count", () => {
        const first = TECHNIQUES[0];
        const checks = checkAll(first);
        let answers = answerAll(first, {}, true);
        answers = answerAll(first, answers, false);

        const stats = runStats(TECHNIQUES, checks, answers);
        expect(stats.completed).toBe(1);
        expect(stats.correct).toBe(0);
        expect(stats.answered).toBe(2);
        expect(stats.allComplete).toBe(false);
    });
});

describe("scoreRun", () => {
    test("perfect run is 100 points and 3 stars", () => {
        expect(scoreRun(14, 14)).toEqual({ score: 100, stars: 3 });
        expect(scoreRun(2, 2)).toEqual({ score: 100, stars: 3 });
    });

    test("star thresholds use accuracy 80% and 60%", () => {
        expect(scoreRun(12, 14)).toEqual({ score: 86, stars: 2 });
        expect(scoreRun(11, 14)).toEqual({ score: 79, stars: 1 });
        expect(scoreRun(9, 14)).toEqual({ score: 64, stars: 1 });
        expect(scoreRun(8, 14)).toEqual({ score: 57, stars: 0 });
        expect(scoreRun(0, 14)).toEqual({ score: 0, stars: 0 });
    });

    test("clamps out-of-range input", () => {
        expect(scoreRun(20, 14)).toEqual({ score: 100, stars: 3 });
        expect(scoreRun(-3, 14)).toEqual({ score: 0, stars: 0 });
        expect(scoreRun(5, 0)).toEqual({ score: 0, stars: 0 });
        expect(scoreRun(5, -2)).toEqual({ score: 0, stars: 0 });
    });
});

describe("navigation helpers", () => {
    test("firstIncompleteId finds the first unfinished technique", () => {
        expect(firstIncompleteId(TECHNIQUES, {}, {})).toBe(TECHNIQUES[0].id);
        expect(firstIncompleteId([], {}, {})).toBeNull();

        const first = TECHNIQUES[0];
        const checks = checkAll(first);
        const answers = answerAll(first);
        expect(firstIncompleteId(TECHNIQUES, checks, answers)).toBe(
            TECHNIQUES[1].id,
        );
    });

    test("nextTechniqueId skips completed techniques and wraps around", () => {
        expect(nextTechniqueId(TECHNIQUES, {}, {}, TECHNIQUES[0].id)).toBe(
            TECHNIQUES[1].id,
        );
        expect(
            nextTechniqueId(
                TECHNIQUES,
                {},
                {},
                TECHNIQUES[TECHNIQUES.length - 1].id,
            ),
        ).toBe(TECHNIQUES[0].id);
    });

    test("nextTechniqueId returns null when all are complete", () => {
        let checks: CheckState = {};
        let answers: AnswerMap = {};
        for (const technique of TECHNIQUES) {
            checks = checkAll(technique, checks);
            answers = answerAll(technique, answers);
        }
        expect(
            nextTechniqueId(TECHNIQUES, checks, answers, TECHNIQUES[0].id),
        ).toBeNull();
        expect(nextTechniqueId([], {}, {}, TECHNIQUES[0].id)).toBeNull();
    });

    test("nextTechniqueId handles an unknown current id", () => {
        expect(
            nextTechniqueId(
                TECHNIQUES,
                {},
                {},
                "not-a-technique" as Technique["id"],
            ),
        ).toBe(TECHNIQUES[0].id);
    });
});
