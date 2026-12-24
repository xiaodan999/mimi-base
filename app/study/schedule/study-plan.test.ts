import { describe, expect, test } from "bun:test";

import type { Module } from "../types";
import { buildStudyPlan, PLAN_MINUTES } from "./study-plan";

const modules: Module[] = [
    { id: "m1", name: "阴阳五行", icon: "☯️", c: "#ef4444", desc: "" },
    { id: "m2", name: "藏象", icon: "🫀", c: "#f59e0b", desc: "" },
    { id: "m3", name: "诊断", icon: "🔍", c: "#8b5cf6", desc: "" },
];

const examDate = "2027-01-12T16:00:00+08:00";
const today = new Date(2026, 11, 24, 10, 0, 0);

describe("buildStudyPlan", () => {
    test("从今天排到考试当天，包含各阶段与模拟考", () => {
        const plan = buildStudyPlan({
            examDate,
            today,
            minutesPerDay: 30,
            modules,
        });

        expect(plan.passed).toBe(false);
        expect(plan.totalDays).toBe(20);
        expect(plan.days).toHaveLength(20);
        expect(plan.days[0].isToday).toBe(true);
        expect(plan.days[0].key).toBe("2026-12-24");
        expect(plan.days.at(-1)?.isExamDay).toBe(true);
        expect(plan.examTimeLabel).toBe("16:00");

        const phases = new Set(plan.phases.map((phase) => phase.id));
        expect(phases.has("acquire")).toBe(true);
        expect(phases.has("consolidate")).toBe(true);
        expect(phases.has("recall")).toBe(true);
        expect(phases.has("mock")).toBe(true);
        expect(phases.has("final")).toBe(true);

        expect(plan.days.some((day) => day.phase === "mock")).toBe(true);
        const mock = plan.days.find((day) => day.phase === "mock");
        expect(mock?.tasks.some((task) => task.kind === "exam")).toBe(true);
    });

    test("每天任务总时长不超过设定时长，且每个任务都能跳到有效板块", () => {
        const validSections = new Set([
            "cards",
            "quiz",
            "flashcards",
            "exam",
            "wrong",
            "visual",
            "memo",
            "terms",
        ]);
        for (const minutes of PLAN_MINUTES) {
            const plan = buildStudyPlan({
                examDate,
                today,
                minutesPerDay: minutes,
                modules,
            });
            for (const day of plan.days) {
                const total = day.tasks.reduce(
                    (sum, task) => sum + task.minutes,
                    0,
                );
                expect(total).toBeLessThanOrEqual(minutes);
                expect(total).toBeGreaterThan(0);
                for (const task of day.tasks) {
                    expect(validSections.has(task.section)).toBe(true);
                    expect(task.minutes).toBeGreaterThan(0);
                }
            }
        }
    });

    test("任务时长可调，模拟考卷型随时长变化", () => {
        const short = buildStudyPlan({
            examDate,
            today,
            minutesPerDay: 30,
            modules,
        });
        const long = buildStudyPlan({
            examDate,
            today,
            minutesPerDay: 120,
            modules,
        });
        const shortExam = short.days
            .find((day) => day.phase === "mock")
            ?.tasks.find((task) => task.kind === "exam");
        const longExam = long.days
            .find((day) => day.phase === "mock")
            ?.tasks.find((task) => task.kind === "exam");

        expect(shortExam?.title).toContain("快速卷");
        expect(shortExam?.minutes).toBe(20);
        expect(longExam?.title).toContain("全真卷");
        expect(longExam?.minutes).toBe(90);
    });

    test("最后一天是轻量冲刺，考试当天不安排模拟考", () => {
        const plan = buildStudyPlan({
            examDate,
            today,
            minutesPerDay: 60,
            modules,
        });
        const examDay = plan.days.at(-1);
        expect(examDay?.isExamDay).toBe(true);
        expect(examDay?.tasks.some((task) => task.kind === "exam")).toBe(false);
        expect(examDay?.tasks.some((task) => task.kind === "memo")).toBe(true);
        expect(examDay?.tasks.some((task) => task.kind === "flashcards")).toBe(
            true,
        );
    });

    test("学习阶段会轮换模块，知识卡任务带模块 id", () => {
        const plan = buildStudyPlan({
            examDate,
            today,
            minutesPerDay: 60,
            modules,
        });
        const cardTasks = plan.days.flatMap((day) =>
            day.tasks.filter((task) => task.kind === "cards"),
        );
        expect(cardTasks.length).toBeGreaterThan(0);
        expect(
            cardTasks.every((task) =>
                modules.some((mod) => mod.id === task.moduleId),
            ),
        ).toBe(true);
        expect(new Set(cardTasks.map((task) => task.moduleId)).size).toBe(3);
    });

    test("考试日期已过时标记 passed 并保留冲刺建议", () => {
        const plan = buildStudyPlan({
            examDate,
            today: new Date(2027, 2, 1),
            minutesPerDay: 30,
            modules,
        });
        expect(plan.passed).toBe(true);
        expect(plan.days).toHaveLength(1);
        expect(plan.finalTips.length).toBeGreaterThan(0);
    });

    test("没有考试日期时返回空白计划与提示", () => {
        const plan = buildStudyPlan({ today, modules });
        expect(plan.days).toEqual([]);
        expect(plan.phases).toEqual([]);
        expect(plan.finalTips.length).toBeGreaterThan(0);
    });

    test("只剩 1 天（考试当天）标记为 final 而不是 acquire", () => {
        const plan = buildStudyPlan({
            examDate,
            today: new Date(2027, 0, 12, 9, 0, 0),
            minutesPerDay: 30,
            modules,
        });
        expect(plan.days).toHaveLength(1);
        expect(plan.days[0].isExamDay).toBe(true);
        expect(plan.days[0].phase).toBe("final");
        expect(plan.phases.map((phase) => phase.id)).toEqual(["final"]);
        expect(plan.days[0].tasks.some((task) => task.kind === "memo")).toBe(
            true,
        );
    });

    test("考试日期已过时当天仍归为 final", () => {
        const plan = buildStudyPlan({
            examDate,
            today: new Date(2027, 2, 1),
            minutesPerDay: 30,
            modules,
        });
        expect(plan.passed).toBe(true);
        expect(plan.days[0].phase).toBe("final");
        expect(plan.days[0].focus).toContain("冲刺手册");
    });

    test("只剩 5 天时仍安排模拟考和冲刺日", () => {
        const plan = buildStudyPlan({
            examDate,
            today: new Date(2027, 0, 8),
            minutesPerDay: 30,
            modules,
        });
        expect(plan.days).toHaveLength(5);
        expect(plan.days.some((day) => day.phase === "mock")).toBe(true);
        expect(plan.days.filter((day) => day.phase === "final")).toHaveLength(
            2,
        );
    });
});
