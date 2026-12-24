import { describe, expect, test } from "bun:test";

import {
    CYCLE_LENGTH,
    CYCLE_MISTAKE_PENALTY,
    CYCLE_POINTS,
    cycleFor,
    cyclePoints,
    cycleSummary,
    ELEMENT_META,
    ELEMENTS,
    FIVE_CLEAN_TOTAL,
    GENERATE_CYCLE,
    generates,
    isCorrectSlot,
    isElementId,
    nextHint,
    nextInCycle,
    orderMatches,
    OVERCOME_CYCLE,
    overcomes,
    placementError,
    placementSuccess,
    QUIZ_QUESTIONS,
    relationBetween,
    scoreFiveRun,
} from "./logic";

describe("five element cycles", () => {
    test("lists the five elements exactly once in generation order", () => {
        expect(ELEMENTS.map((item) => item.label)).toEqual([
            "木",
            "火",
            "土",
            "金",
            "水",
        ]);
        expect(GENERATE_CYCLE).toEqual([
            "wood",
            "fire",
            "earth",
            "metal",
            "water",
        ]);
        expect(new Set(GENERATE_CYCLE).size).toBe(CYCLE_LENGTH);
    });

    test("overcoming cycle skips one element each step", () => {
        expect(OVERCOME_CYCLE).toEqual([
            "wood",
            "earth",
            "water",
            "fire",
            "metal",
        ]);
        expect(new Set(OVERCOME_CYCLE).size).toBe(CYCLE_LENGTH);
    });

    test("nextInCycle wraps from water to wood for generation", () => {
        expect(nextInCycle(GENERATE_CYCLE, "wood")).toBe("fire");
        expect(nextInCycle(GENERATE_CYCLE, "fire")).toBe("earth");
        expect(nextInCycle(GENERATE_CYCLE, "earth")).toBe("metal");
        expect(nextInCycle(GENERATE_CYCLE, "metal")).toBe("water");
        expect(nextInCycle(GENERATE_CYCLE, "water")).toBe("wood");
    });

    test("nextInCycle wraps from metal to wood for overcoming", () => {
        expect(
            OVERCOME_CYCLE.map((id, index) => [
                id,
                nextInCycle(OVERCOME_CYCLE, id),
            ]),
        ).toEqual([
            ["wood", "earth"],
            ["earth", "water"],
            ["water", "fire"],
            ["fire", "metal"],
            ["metal", "wood"],
        ]);
    });

    test("generates and overcomes are directional", () => {
        expect(generates("wood", "fire")).toBe(true);
        expect(generates("fire", "wood")).toBe(false);
        expect(generates("wood", "earth")).toBe(false);
        expect(overcomes("wood", "earth")).toBe(true);
        expect(overcomes("earth", "wood")).toBe(false);
        expect(overcomes("metal", "wood")).toBe(true);
    });

    test("classifies adjacent pairs and rejects non-adjacent pairs", () => {
        expect(relationBetween("wood", "fire")).toBe("相生");
        expect(relationBetween("water", "wood")).toBe("相生");
        expect(relationBetween("wood", "earth")).toBe("相克");
        expect(relationBetween("fire", "metal")).toBe("相克");
        // 木侮金是相侮（反克），不是正常相克或相生
        expect(relationBetween("wood", "metal")).toBeNull();
        expect(relationBetween("earth", "water")).toBe("相克");
    });

    test("element metadata covers organs and natures for all elements", () => {
        expect(ELEMENTS.map((item) => item.organ)).toEqual([
            "肝",
            "心",
            "脾",
            "肺",
            "肾",
        ]);
        expect(ELEMENTS.every((item) => item.nature.length > 0)).toBe(true);
        expect(ELEMENT_META.metal.color).toMatch(/^#[0-9a-f]{6}$/i);
    });

    test("isElementId accepts only known element ids", () => {
        expect(isElementId("wood")).toBe(true);
        expect(isElementId("water")).toBe(true);
        expect(isElementId("metal ")).toBe(false);
        expect(isElementId("toString")).toBe(false);
    });
});

describe("ordering checks and guidance", () => {
    test("orderMatches requires the full cycle in exact order", () => {
        expect(orderMatches(GENERATE_CYCLE, GENERATE_CYCLE)).toBe(true);
        expect(orderMatches(OVERCOME_CYCLE, GENERATE_CYCLE)).toBe(false);
        expect(orderMatches(GENERATE_CYCLE, [...GENERATE_CYCLE, null])).toBe(
            false,
        );
        const rotated = [...GENERATE_CYCLE.slice(1), GENERATE_CYCLE[0]];
        expect(orderMatches(GENERATE_CYCLE, rotated)).toBe(false);
    });

    test("isCorrectSlot checks each slot against its cycle", () => {
        expect(isCorrectSlot(GENERATE_CYCLE, 2, "earth")).toBe(true);
        expect(isCorrectSlot(GENERATE_CYCLE, 2, "water")).toBe(false);
        expect(isCorrectSlot(OVERCOME_CYCLE, 1, "earth")).toBe(true);
        expect(isCorrectSlot(OVERCOME_CYCLE, 1, "fire")).toBe(false);
        expect(isCorrectSlot(OVERCOME_CYCLE, 5, "wood")).toBe(false);
    });

    test("hint starts from wood and explains the next relation", () => {
        expect(nextHint("generate", 0)).toContain("木");
        expect(nextHint("generate", 1)).toContain("木生火");
        expect(nextHint("generate", 1)).toContain("火");
        expect(nextHint("generate", 4)).toContain("金生水");
        expect(nextHint("generate", 4)).toContain("水");
        expect(nextHint("generate", 5)).toContain("水生木");
        expect(nextHint("overcome", 1)).toContain("木克土");
        expect(nextHint("overcome", 1)).toContain("所胜");
        expect(nextHint("overcome", 5)).toContain("木克土");
    });

    test("placement feedback names the expected element and relation", () => {
        const wrong = placementError("generate", 1, "earth");
        expect(wrong).toContain("火");
        expect(wrong).toContain("木生火");
        expect(wrong).toContain("退回");

        const start = placementError("overcome", 0, "fire");
        expect(start).toContain("起点");
        expect(start).toContain("木");

        expect(placementSuccess("generate", 1)).toContain("木生火");
        expect(placementSuccess("overcome", 1)).toContain("木克土");
        expect(placementSuccess("overcome", 1)).toContain("所胜");
    });

    test("cycle summaries spell out all five relations", () => {
        expect(cycleSummary("generate")).toBe(
            "木生火、火生土、土生金、金生水、水生木",
        );
        expect(cycleSummary("overcome")).toBe(
            "木克土、土克水、水克火、火克金、金克木",
        );
        expect(cycleFor("generate")).toBe(GENERATE_CYCLE);
        expect(cycleFor("overcome")).toBe(OVERCOME_CYCLE);
    });
});

describe("quiz bank", () => {
    test("has 5–8 unique questions with valid answers and explanations", () => {
        expect(QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(5);
        expect(QUIZ_QUESTIONS.length).toBeLessThanOrEqual(8);
        expect(new Set(QUIZ_QUESTIONS.map((item) => item.id)).size).toBe(
            QUIZ_QUESTIONS.length,
        );
        for (const question of QUIZ_QUESTIONS) {
            expect(question.options.length).toBeGreaterThanOrEqual(2);
            expect(question.answer).toBeGreaterThanOrEqual(0);
            expect(question.answer).toBeLessThan(question.options.length);
            expect(question.stem.length).toBeGreaterThan(4);
            expect(question.explanation.length).toBeGreaterThan(8);
        }
        expect(QUIZ_QUESTIONS.some((item) => item.kind === "single")).toBe(
            true,
        );
        expect(QUIZ_QUESTIONS.some((item) => item.kind === "judge")).toBe(true);
    });

    test("covers 相生、相克、所胜、相乘 and 相侮", () => {
        const tags = new Set<string>(QUIZ_QUESTIONS.map((item) => item.tag));
        for (const tag of ["相生", "相克", "所胜", "相乘", "相侮"]) {
            expect(tags.has(tag)).toBe(true);
        }
    });

    test("answers match the classical five-element rules", () => {
        const answerOf = (id: string): string => {
            const question = QUIZ_QUESTIONS.find((item) => item.id === id);
            if (!question) throw new Error(`missing quiz question ${id}`);
            return question.options[question.answer];
        };

        expect(answerOf("five-q1")).toBe("木 → 火 → 土 → 金 → 水 → 木");
        expect(answerOf("five-q2")).toBe("木生火");
        expect(answerOf("five-q3")).toBe("木与土");
        // 火克金，故金为火之所胜
        expect(answerOf("five-q4")).toBe("金");
        // 肝气横逆犯脾 = 木乘土
        expect(answerOf("five-q5")).toBe("木乘土");
        // 肝火犯肺 = 木侮金（反克）
        expect(answerOf("five-q6")).toBe("木侮金");
        expect(answerOf("five-q7")).toBe("正确");
        expect(answerOf("five-q8")).toBe("错误");
    });
});

describe("scoreFiveRun", () => {
    test("a clean run earns 100 points and 3 stars", () => {
        const result = scoreFiveRun({
            generateMistakes: 0,
            overcomeMistakes: 0,
            quizCorrect: QUIZ_QUESTIONS.length,
            completed: true,
        });
        expect(result).toEqual({ score: 100, stars: 3 });
        expect(FIVE_CLEAN_TOTAL).toBe(2 + QUIZ_QUESTIONS.length);
    });

    test("each cycle mistake costs the configured penalty and clamps at zero", () => {
        expect(cyclePoints(0)).toBe(CYCLE_POINTS);
        expect(cyclePoints(1)).toBe(CYCLE_POINTS - CYCLE_MISTAKE_PENALTY);
        expect(cyclePoints(2)).toBe(CYCLE_POINTS - 2 * CYCLE_MISTAKE_PENALTY);
        expect(cyclePoints(99)).toBe(0);
        expect(cyclePoints(-5)).toBe(CYCLE_POINTS);
    });

    test("one minor error still allows 3 stars", () => {
        const oneCycleSlip = scoreFiveRun({
            generateMistakes: 1,
            overcomeMistakes: 0,
            quizCorrect: QUIZ_QUESTIONS.length,
            completed: true,
        });
        expect(oneCycleSlip).toEqual({ score: 95, stars: 3 });

        const oneQuizSlip = scoreFiveRun({
            generateMistakes: 0,
            overcomeMistakes: 0,
            quizCorrect: QUIZ_QUESTIONS.length - 1,
            completed: true,
        });
        expect(oneQuizSlip).toEqual({ score: 95, stars: 3 });
    });

    test("two quiz misses drop to 2 stars even with clean cycles", () => {
        const result = scoreFiveRun({
            generateMistakes: 0,
            overcomeMistakes: 0,
            quizCorrect: QUIZ_QUESTIONS.length - 2,
            quizTotal: QUIZ_QUESTIONS.length,
            completed: true,
        });
        // 6/8 * 40 = 30 + 60 = 90，但 3 星要求速答至少对 7/8
        expect(result.score).toBe(90);
        expect(result.stars).toBe(2);
    });

    test("more mistakes lower the star tier", () => {
        const threeInOneCycle = scoreFiveRun({
            generateMistakes: 3,
            overcomeMistakes: 0,
            quizCorrect: QUIZ_QUESTIONS.length,
            completed: true,
        });
        // 15 + 30 + 40 = 85
        expect(threeInOneCycle).toEqual({ score: 85, stars: 2 });

        const threeEach = scoreFiveRun({
            generateMistakes: 3,
            overcomeMistakes: 3,
            quizCorrect: QUIZ_QUESTIONS.length,
            completed: true,
        });
        // 15 + 15 + 40 = 70
        expect(threeEach).toEqual({ score: 70, stars: 1 });
    });

    test("zero quiz correct and many mistakes can score 0 stars", () => {
        const result = scoreFiveRun({
            generateMistakes: 10,
            overcomeMistakes: 10,
            quizCorrect: 0,
            completed: true,
        });
        expect(result).toEqual({ score: 0, stars: 0 });
    });

    test("clamps out-of-range quiz counts and rejects incomplete runs", () => {
        const clampedHigh = scoreFiveRun({
            generateMistakes: 0,
            overcomeMistakes: 0,
            quizCorrect: 99,
            completed: true,
        });
        expect(clampedHigh.score).toBe(100);

        const incomplete = scoreFiveRun({
            generateMistakes: 0,
            overcomeMistakes: 0,
            quizCorrect: QUIZ_QUESTIONS.length,
            completed: false,
        });
        expect(incomplete).toEqual({ score: 0, stars: 0 });
    });
});
