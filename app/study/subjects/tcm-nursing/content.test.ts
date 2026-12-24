import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

import { EXAM_PRESETS, keywordRatio } from "../../engine";
import { TCM_BANK, TCM_CARDS } from "./index";
import { TCM_MODULES } from "./modules";

const allowedTags = /^(?:<\/?(?:b|strong)\s*>|<br\s*\/?>)$/i;

function richValues() {
    const values: { where: string; value: string }[] = [];
    for (const card of TCM_CARDS) {
        card.points?.forEach((value, index) =>
            values.push({ where: `${card.id}.points[${index}]`, value }),
        );
        if (card.memo)
            values.push({ where: `${card.id}.memo`, value: card.memo });
        if (card.trap)
            values.push({ where: `${card.id}.trap`, value: card.trap });
        card.sections?.forEach((section, sectionIndex) =>
            section.items.forEach((value, index) =>
                values.push({
                    where: `${card.id}.sections[${sectionIndex}].items[${index}]`,
                    value,
                }),
            ),
        );
        card.table?.rows.forEach((row, rowIndex) =>
            row.forEach((value, cellIndex) =>
                values.push({
                    where: `${card.id}.table[${rowIndex}][${cellIndex}]`,
                    value,
                }),
            ),
        );
    }
    return values;
}

describe("中医护理内容质量", () => {
    test("卡片 id 唯一、模块有效、字段齐全", () => {
        const ids = new Set<string>();
        const moduleIds = new Set(TCM_MODULES.map((mod) => mod.id));
        const tags = new Set(["核心", "高频", "易错", "必背", "衍生"]);
        for (const card of TCM_CARDS) {
            expect(ids.has(card.id)).toBe(false);
            ids.add(card.id);
            expect(moduleIds.has(card.m)).toBe(true);
            expect(tags.has(card.tag)).toBe(true);
            expect(card.t.length).toBeGreaterThan(0);
            expect(card.points?.length ?? 0).toBeGreaterThanOrEqual(3);
            expect(card.memo?.length ?? 0).toBeGreaterThan(3);
            expect(card.trap?.length ?? 0).toBeGreaterThan(3);
            if (card.demo) expect(card.demo.startsWith("tcm-")).toBe(true);
        }
    });

    test("卡片富文本只用 renderRichText 认识的标签", () => {
        const bad = richValues().flatMap(({ where, value }) =>
            (value.match(/<\/?[a-zA-Z][^>]*>/g) ?? [])
                .filter((tag) => !allowedTags.test(tag))
                .map((tag) => `${where}: ${tag}`),
        );
        expect(bad).toEqual([]);
    });

    test("题库 id 唯一、模块/卡片引用有效、解析完整", () => {
        const ids = new Set<string>();
        const cardIds = new Set(TCM_CARDS.map((card) => card.id));
        const moduleIds = new Set(TCM_MODULES.map((mod) => mod.id));
        for (const item of TCM_BANK) {
            expect(ids.has(item.id)).toBe(false);
            ids.add(item.id);
            expect(moduleIds.has(item.m)).toBe(true);
            if (item.card) expect(cardIds.has(item.card)).toBe(true);
            expect(item.stem.length).toBeGreaterThan(
                item.type === "term" ? 0 : 3,
            );
            expect(item.exp?.length ?? 0).toBeGreaterThan(8);
        }
    });

    test("题型结构合法", () => {
        for (const item of TCM_BANK) {
            if (item.type === "single") {
                expect(item.o).toHaveLength(4);
                expect(Number.isInteger(item.a)).toBe(true);
                expect(item.a).toBeGreaterThanOrEqual(0);
                expect(item.a).toBeLessThan(4);
            } else if (item.type === "multi") {
                expect(item.o.length).toBeGreaterThanOrEqual(4);
                expect(item.o.length).toBeLessThanOrEqual(5);
                expect(item.a.length).toBeGreaterThanOrEqual(2);
                expect(new Set(item.a).size).toBe(item.a.length);
                for (const index of item.a) {
                    expect(index).toBeGreaterThanOrEqual(0);
                    expect(index).toBeLessThan(item.o.length);
                }
            } else if (item.type === "blank") {
                expect(item.stem).toContain("____");
                expect(item.ans.length).toBeGreaterThan(0);
                expect(item.ans.every((answer) => answer.length > 0)).toBe(
                    true,
                );
            } else {
                expect(item.ans.length).toBeGreaterThan(8);
                expect(item.keys.length).toBeGreaterThanOrEqual(3);
                // 参考答案本身必须覆盖大部分关键词，否则模拟考按关键词判分时
                // 连标准答案都可能被判错。
                expect(
                    keywordRatio(item.ans, item.keys),
                ).toBeGreaterThanOrEqual(0.8);
            }
        }
    });

    test("题量与题型满足所有模拟考预设", () => {
        expect(TCM_BANK.length).toBeGreaterThanOrEqual(100);
        const byType = new Map<string, number>();
        for (const item of TCM_BANK) {
            byType.set(item.type, (byType.get(item.type) ?? 0) + 1);
        }
        for (const preset of EXAM_PRESETS) {
            for (const [type, count] of Object.entries(preset.counts)) {
                expect(byType.get(type) ?? 0).toBeGreaterThanOrEqual(
                    count ?? 0,
                );
            }
        }
        for (const mod of TCM_MODULES) {
            const count = TCM_BANK.filter((item) => item.m === mod.id).length;
            expect(count).toBeGreaterThanOrEqual(10);
        }
    });

    test("题库存量足够覆盖全部题型且有情景题", () => {
        const scenarios = TCM_BANK.filter((item) =>
            /患者|病人|护理|情景|病例/.test(item.stem),
        );
        expect(scenarios.length).toBeGreaterThanOrEqual(20);
    });
});

describe("穴位与经络数据集", () => {
    const root = path.resolve(import.meta.dir, "data");
    const meridians = JSON.parse(
        readFileSync(path.join(root, "meridians.json"), "utf8"),
    ) as {
        id: string;
        name: string;
        path: number[][];
        color: string;
        pointCount: number;
    }[];
    const points = JSON.parse(
        readFileSync(path.join(root, "acupuncture-points.json"), "utf8"),
    ) as {
        id: string;
        code: string;
        name: string;
        meridianId: string;
        position: number[];
        location: string;
        functions: string[];
        precautions: string[];
    }[];

    test("十四条经脉数据完整、路径为三维点", () => {
        expect(meridians).toHaveLength(14);
        expect(new Set(meridians.map((item) => item.id)).size).toBe(14);
        for (const meridian of meridians) {
            expect(meridian.name.length).toBeGreaterThan(1);
            expect(meridian.color).toMatch(/^#[0-9a-fA-F]{6}$/);
            expect(meridian.path.length).toBeGreaterThanOrEqual(4);
            for (const point of meridian.path) {
                expect(point).toHaveLength(3);
                expect(point.every((value) => Number.isFinite(value))).toBe(
                    true,
                );
                expect(Math.abs(point[0])).toBeLessThan(2);
                expect(point[1]).toBeGreaterThanOrEqual(0);
                expect(point[1]).toBeLessThanOrEqual(4);
                expect(Math.abs(point[2])).toBeLessThan(2);
            }
        }
    });

    test("三十二个常用穴位归经有效、定位与安全信息齐全", () => {
        expect(points).toHaveLength(32);
        expect(new Set(points.map((item) => item.id)).size).toBe(32);
        const meridianIds = new Set(meridians.map((item) => item.id));
        for (const point of points) {
            expect(meridianIds.has(point.meridianId)).toBe(true);
            expect(point.code).toBe(point.id);
            expect(point.position).toHaveLength(3);
            expect(
                point.position.every((value) => Number.isFinite(value)),
            ).toBe(true);
            expect(Math.abs(point.position[0])).toBeLessThan(2);
            expect(point.position[1]).toBeGreaterThanOrEqual(0);
            expect(point.position[1]).toBeLessThanOrEqual(4);
            expect(point.location.length).toBeGreaterThan(6);
            expect(point.functions.length).toBeGreaterThanOrEqual(2);
            expect(point.precautions.length).toBeGreaterThanOrEqual(1);
        }
    });
});
