import { describe, expect, test } from "bun:test";

import {
    GAME_ID,
    STEP_META,
    SYNDROME_CASES,
    SYNDROME_DISCLAIMER,
    type SyndromeCase,
} from "./cases";
import {
    canSubmitAnswer,
    CASE_POINTS,
    type CaseVerdict,
    gradeCase,
    MIN_SYMPTOM_SELECTION,
    NURSING_POINTS,
    optionLabel,
    PATTERN_POINTS,
    scoreSyndromeRun,
    symptomFeedback,
} from "./logic";

function makeVerdicts(
    patternCorrect: number,
    nursingCorrect: number,
    total = SYNDROME_CASES.length,
): CaseVerdict[] {
    return Array.from({ length: total }, (_, index) => {
        const patternOk = index < patternCorrect;
        const nursingOk = index < nursingCorrect;
        return {
            caseId: SYNDROME_CASES[index]?.id ?? `case-${index}`,
            patternOk,
            nursingOk,
            points:
                (patternOk ? PATTERN_POINTS : 0) +
                (nursingOk ? NURSING_POINTS : 0),
        };
    });
}

function correctOption(
    item: SyndromeCase,
    kind: "pattern" | "nursing",
): string {
    return kind === "pattern" ? item.correctPattern : item.correctNursing;
}

describe("GAME_ID and disclaimer", () => {
    test("uses the registered tcm-syndrome game id", () => {
        expect(GAME_ID).toBe("tcm-syndrome");
    });

    test("disclaimer states fictional, non-official and local-protocol limits", () => {
        expect(SYNDROME_DISCLAIMER).toContain("虚构");
        expect(SYNDROME_DISCLAIMER).toContain("不对应任何真实患者");
        expect(SYNDROME_DISCLAIMER).toContain("官方考试真题");
        expect(SYNDROME_DISCLAIMER).toContain("医院制度");
        expect(SYNDROME_DISCLAIMER).toContain("现代急救");
    });
});

describe("SYNDROME_CASES", () => {
    test("has 6–8 fictional cases with unique ids and ordered titles", () => {
        expect(SYNDROME_CASES.length).toBeGreaterThanOrEqual(6);
        expect(SYNDROME_CASES.length).toBeLessThanOrEqual(8);
        expect(new Set(SYNDROME_CASES.map((item) => item.id)).size).toBe(
            SYNDROME_CASES.length,
        );
        expect(new Set(SYNDROME_CASES.map((item) => item.title)).size).toBe(
            SYNDROME_CASES.length,
        );
        SYNDROME_CASES.forEach((item, index) => {
            expect(item.title).toContain(`病例 ${index + 1} ·`);
        });
    });

    test("covers the eight classic nursing patterns in order", () => {
        const labels = SYNDROME_CASES.map((item) => {
            const option = item.patternOptions.find(
                (candidate) => candidate.id === item.correctPattern,
            );
            return option?.label;
        });
        expect(labels).toEqual([
            "气虚证",
            "血虚证",
            "阳虚证",
            "阴虚证",
            "气滞证",
            "血瘀证",
            "痰湿证",
            "湿热证",
        ]);
    });

    test("every case has a patient card, key symptoms and a safety note", () => {
        for (const item of SYNDROME_CASES) {
            expect(item.patient.age).toBeGreaterThan(0);
            expect(["男", "女"]).toContain(item.patient.sex);
            expect(item.patient.setting.length).toBeGreaterThan(3);
            expect(item.patient.history.length).toBeGreaterThan(20);
            expect(item.patient.vitals.length).toBeGreaterThan(10);

            expect(item.symptoms.length).toBeGreaterThanOrEqual(6);
            expect(new Set(item.symptoms.map((s) => s.id)).size).toBe(
                item.symptoms.length,
            );
            expect(
                item.symptoms.filter((symptom) => symptom.key).length,
            ).toBeGreaterThanOrEqual(3);
            expect(item.symptoms.some((symptom) => !symptom.key)).toBe(true);
            for (const symptom of item.symptoms) {
                expect(symptom.label.length).toBeGreaterThan(1);
            }

            expect(item.safety.text.length).toBeGreaterThan(20);
            expect(item.safety.text).toContain("现代");
        }
    });

    test("each case has exactly one correct pattern option and one correct nursing option", () => {
        for (const item of SYNDROME_CASES) {
            expect(item.patternOptions).toHaveLength(4);
            expect(new Set(item.patternOptions.map((o) => o.id)).size).toBe(4);
            expect(
                item.patternOptions.filter(
                    (option) => option.id === item.correctPattern,
                ),
            ).toHaveLength(1);
            for (const option of item.patternOptions) {
                expect(option.label.length).toBeGreaterThan(1);
                expect(option.why.length).toBeGreaterThan(20);
            }

            expect(item.nursingOptions).toHaveLength(4);
            expect(new Set(item.nursingOptions.map((o) => o.id)).size).toBe(4);
            expect(
                item.nursingOptions.filter(
                    (option) => option.id === item.correctNursing,
                ),
            ).toHaveLength(1);
            for (const option of item.nursingOptions) {
                expect(option.label.length).toBeGreaterThan(3);
                expect(option.detail?.length ?? 0).toBeGreaterThan(10);
                expect(option.why.length).toBeGreaterThan(20);
            }
        }
    });

    test("every case has all five explanation steps, naming the correct answers", () => {
        expect(STEP_META).toHaveLength(5);
        expect(STEP_META.map((step) => step.id)).toEqual([
            "focus",
            "locate",
            "pattern",
            "nursing",
            "observe",
        ]);
        expect(STEP_META.map((step) => step.label)).toEqual([
            "抓主症",
            "辨病位 / 病性",
            "确定证型",
            "护则与护理措施",
            "观察与安全提示",
        ]);
        expect(STEP_META.map((step) => step.mark)).toEqual([
            "①",
            "②",
            "③",
            "④",
            "⑤",
        ]);

        for (const item of SYNDROME_CASES) {
            for (const step of STEP_META) {
                expect(item.steps[step.id].length).toBeGreaterThan(20);
            }

            const pattern = item.patternOptions.find(
                (option) => option.id === item.correctPattern,
            );
            const nursing = item.nursingOptions.find(
                (option) => option.id === item.correctNursing,
            );
            expect(pattern).toBeDefined();
            expect(nursing).toBeDefined();
            if (!pattern || !nursing) continue;
            expect(item.steps.pattern).toContain(pattern.label);
            expect(item.steps.nursing).toContain(nursing.label);
        }
    });

    test("red-flag cases explicitly require modern emergency assessment first", () => {
        const redFlagCases = SYNDROME_CASES.filter(
            (item) => item.safety.redFlag,
        );
        expect(redFlagCases.length).toBeGreaterThanOrEqual(1);
        for (const item of redFlagCases) {
            expect(item.safety.text).toContain("现代");
            expect(item.safety.text).toContain("急救");
            expect(item.safety.text).toContain("不得延误");
            expect(item.patient.history).toContain("现代医学评估");
        }
    });
});

describe("gradeCase", () => {
    const item = SYNDROME_CASES[0];

    test("scores pattern 60 and nursing 40", () => {
        expect(
            gradeCase(item, item.correctPattern, item.correctNursing),
        ).toEqual({
            caseId: item.id,
            patternOk: true,
            nursingOk: true,
            points: 100,
        });
        expect(gradeCase(item, item.correctPattern, "wrong")).toEqual({
            caseId: item.id,
            patternOk: true,
            nursingOk: false,
            points: 60,
        });
        expect(gradeCase(item, "wrong", item.correctNursing)).toEqual({
            caseId: item.id,
            patternOk: false,
            nursingOk: true,
            points: 40,
        });
        expect(gradeCase(item, null, null)).toEqual({
            caseId: item.id,
            patternOk: false,
            nursingOk: false,
            points: 0,
        });
    });

    test("rejects wrong ids for the other category", () => {
        const pattern = correctOption(item, "pattern");
        const nursing = correctOption(item, "nursing");
        expect(gradeCase(item, pattern, pattern).nursingOk).toBe(false);
        expect(gradeCase(item, nursing, nursing).patternOk).toBe(false);
    });
});

describe("scoreSyndromeRun", () => {
    test("constants add up to 100 per case", () => {
        expect(PATTERN_POINTS).toBe(60);
        expect(NURSING_POINTS).toBe(40);
        expect(CASE_POINTS).toBe(100);
    });

    test("a perfect eight-case run is 100 points and 3 stars", () => {
        const result = scoreSyndromeRun(makeVerdicts(8, 8));
        expect(result).toEqual({
            score: 100,
            stars: 3,
            patternCorrect: 8,
            nursingCorrect: 8,
            correctItems: 16,
            totalItems: 16,
            perfect: true,
        });
    });

    test("a worst run is 0 points and 0 stars", () => {
        const result = scoreSyndromeRun(makeVerdicts(0, 0));
        expect(result.score).toBe(0);
        expect(result.stars).toBe(0);
        expect(result.patternCorrect).toBe(0);
        expect(result.nursingCorrect).toBe(0);
        expect(result.correctItems).toBe(0);
        expect(result.totalItems).toBe(16);
        expect(result.perfect).toBe(false);
    });

    test("one wrong pattern loses 60 points and drops to 2 stars", () => {
        const result = scoreSyndromeRun(makeVerdicts(7, 8));
        expect(result.score).toBe(93);
        expect(result.stars).toBe(2);
        expect(result.patternCorrect).toBe(7);
        expect(result.nursingCorrect).toBe(8);
        expect(result.correctItems).toBe(15);
        expect(result.perfect).toBe(false);
    });

    test("one wrong nursing loses 40 points and drops to 2 stars", () => {
        const result = scoreSyndromeRun(makeVerdicts(8, 7));
        expect(result.score).toBe(95);
        expect(result.stars).toBe(2);
        expect(result.perfect).toBe(false);
    });

    test("2-star threshold is 80 points", () => {
        const boundary = scoreSyndromeRun(makeVerdicts(8, 4));
        expect(boundary.score).toBe(80);
        expect(boundary.stars).toBe(2);

        const weightedBoundary = scoreSyndromeRun(makeVerdicts(6, 7));
        expect(weightedBoundary.score).toBe(80);
        expect(weightedBoundary.stars).toBe(2);

        const below = scoreSyndromeRun(makeVerdicts(8, 3));
        expect(below.score).toBe(75);
        expect(below.stars).toBe(1);
    });

    test("1-star threshold is 50 points", () => {
        const boundary = scoreSyndromeRun(makeVerdicts(4, 4));
        expect(boundary.score).toBe(50);
        expect(boundary.stars).toBe(1);

        const below = scoreSyndromeRun(makeVerdicts(3, 4));
        expect(below.score).toBe(43);
        expect(below.stars).toBe(0);

        expect(scoreSyndromeRun(makeVerdicts(8, 0)).stars).toBe(1);
    });

    test("nursing-only strength is not enough for 2 stars", () => {
        const result = scoreSyndromeRun(makeVerdicts(0, 8));
        expect(result.score).toBe(40);
        expect(result.stars).toBe(0);
        expect(result.patternCorrect).toBe(0);
        expect(result.nursingCorrect).toBe(8);
    });

    test("an empty run does not divide by zero", () => {
        const result = scoreSyndromeRun([]);
        expect(result).toEqual({
            score: 0,
            stars: 0,
            patternCorrect: 0,
            nursingCorrect: 0,
            correctItems: 0,
            totalItems: 0,
            perfect: false,
        });
    });
});

describe("optionLabel", () => {
    const item = SYNDROME_CASES[0];

    test("returns the matching label, falls back to id, and marks unanswered", () => {
        const correct = item.patternOptions.find(
            (option) => option.id === item.correctPattern,
        );
        expect(correct).toBeDefined();
        if (!correct) return;
        expect(optionLabel(item.patternOptions, item.correctPattern)).toBe(
            correct.label,
        );
        expect(optionLabel(item.patternOptions, null)).toBe("未作答");
        expect(optionLabel(item.patternOptions, "missing")).toBe("missing");
    });
});

describe("symptomFeedback", () => {
    const item = SYNDROME_CASES[0];
    const keyIds = item.symptoms
        .filter((symptom) => symptom.key)
        .map((symptom) => symptom.id);
    const nonKeyId = item.symptoms.find((symptom) => !symptom.key)?.id ?? "";

    test("reports picked and missed key symptoms", () => {
        const feedback = symptomFeedback(item.symptoms, [
            keyIds[0],
            keyIds[1],
            nonKeyId,
        ]);
        expect(feedback.keyTotal).toBe(keyIds.length);
        expect(feedback.keyPicked).toBe(2);
        expect(feedback.keyMissed).toEqual(keyIds.slice(2));
        expect(feedback.pickedNonKey).toBe(1);
    });

    test("handles empty selections and unknown ids", () => {
        const feedback = symptomFeedback(item.symptoms, ["not-a-symptom"]);
        expect(feedback.keyPicked).toBe(0);
        expect(feedback.keyMissed).toEqual(keyIds);
        expect(feedback.pickedNonKey).toBe(0);
    });
});

describe("canSubmitAnswer", () => {
    test("requires minimum symptoms plus pattern and nursing choices", () => {
        expect(MIN_SYMPTOM_SELECTION).toBe(2);
        expect(
            canSubmitAnswer({
                selectedSymptoms: ["a", "b"],
                patternId: "p",
                nursingId: "n",
            }),
        ).toBe(true);
        expect(
            canSubmitAnswer({
                selectedSymptoms: ["a"],
                patternId: "p",
                nursingId: "n",
            }),
        ).toBe(false);
        expect(
            canSubmitAnswer({
                selectedSymptoms: ["a", "b"],
                patternId: null,
                nursingId: "n",
            }),
        ).toBe(false);
        expect(
            canSubmitAnswer({
                selectedSymptoms: ["a", "b"],
                patternId: "p",
                nursingId: null,
            }),
        ).toBe(false);
        expect(
            canSubmitAnswer({
                selectedSymptoms: ["a", "b"],
                patternId: "",
                nursingId: "n",
            }),
        ).toBe(false);
        expect(
            canSubmitAnswer({
                selectedSymptoms: ["a"],
                patternId: "p",
                nursingId: "n",
                minSymptoms: 1,
            }),
        ).toBe(true);
    });
});
