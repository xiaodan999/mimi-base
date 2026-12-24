import { describe, expect, test } from "bun:test";

import { emptyProgress } from "../../../types";
import {
    ACUPOINTS,
    ANATOMY_DISCLAIMER,
    MERIDIANS,
    ORGAN_FALLBACK_ORDER,
    ORGAN_FALLBACK_SHAPES,
    ORGANS,
    ZANGFU_DISCLAIMER,
} from "./data";
import {
    ANATOMY_WIDGET_KEY,
    BODY_CAMERA_PRESETS,
    CAMERA_TARGET,
    computeHitRadii,
    countExplored,
    filterAcupoints,
    filterByMeridian,
    getCameraPose,
    nearestProjectedAcupoint,
    normalizeSearch,
    organCheckId,
    parseCheckedIds,
    POINT_CHECK_PREFIX,
    pointCheckId,
    pointsForSvgView,
    projectSvg,
    recordWidgetCheck,
    searchAcupoints,
    ZANGFU_CAMERA_PRESETS,
    ZANGFU_CAMERA_TARGET,
    ZANGFU_WIDGET_KEY,
} from "./logic";

describe("anatomy data adapters", () => {
    test("loads 14 meridians in flow order with valid paths", () => {
        expect(MERIDIANS).toHaveLength(14);
        expect(MERIDIANS.map((item) => item.flowOrder)).toEqual(
            Array.from({ length: 14 }, (_, index) => index + 1),
        );
        for (const meridian of MERIDIANS) {
            expect(meridian.id.length).toBeGreaterThan(0);
            expect(meridian.color).toMatch(/^#[0-9a-f]{6}$/i);
            expect(meridian.path.length).toBeGreaterThan(2);
            for (const [x, y, z] of meridian.path) {
                expect(Number.isFinite(x)).toBe(true);
                expect(Number.isFinite(y)).toBe(true);
                expect(Number.isFinite(z)).toBe(true);
                expect(y).toBeGreaterThanOrEqual(0);
                expect(y).toBeLessThanOrEqual(3.6);
            }
        }
    });

    test("loads 32 acupoints that all belong to a known meridian", () => {
        expect(ACUPOINTS).toHaveLength(32);
        const meridianIds = new Set(MERIDIANS.map((item) => item.id));
        const pointIds = new Set<string>();
        for (const point of ACUPOINTS) {
            expect(pointIds.has(point.id)).toBe(false);
            pointIds.add(point.id);
            expect(meridianIds.has(point.meridianId)).toBe(true);
            expect(point.name.length).toBeGreaterThan(0);
            expect(point.pinyin.length).toBeGreaterThan(0);
            expect(point.functions.length).toBeGreaterThan(0);
            expect(point.precautions.length).toBeGreaterThan(0);
            const [x, y, z] = point.position;
            expect(Math.abs(x)).toBeLessThanOrEqual(1);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(3.6);
            expect(Math.abs(z)).toBeLessThanOrEqual(1);
            expect(["front", "back", "side"]).toContain(point.view);
        }
    });

    test("includes required zang-fu organs with distinct TCM and anatomy notes", () => {
        const ids = new Set(ORGANS.map((organ) => organ.id));
        for (const required of [
            "heart",
            "lung",
            "liver",
            "spleen",
            "stomach",
            "kidney",
            "smallIntestine",
            "largeIntestine",
        ]) {
            expect(ids.has(required as (typeof ORGANS)[number]["id"])).toBe(
                true,
            );
        }
        expect(ORGANS.length).toBeGreaterThanOrEqual(10);
        for (const organ of ORGANS) {
            expect(organ.tcmFunctions.length).toBeGreaterThan(0);
            expect(organ.anatomy.length).toBeGreaterThan(10);
            expect(organ.anatomyContrast.length).toBeGreaterThan(10);
            expect(organ.location.length).toBeGreaterThan(5);
            expect(ORGAN_FALLBACK_SHAPES[organ.id].length).toBeGreaterThan(0);
            expect(ORGAN_FALLBACK_ORDER).toContain(organ.id);
        }
        const heart = ORGANS.find((organ) => organ.id === "heart");
        const spleen = ORGANS.find((organ) => organ.id === "spleen");
        expect(heart?.anatomyContrast).toContain("心藏神");
        expect(spleen?.anatomyContrast).toContain("并非仅指解剖学脾脏");
        expect(ANATOMY_DISCLAIMER).toContain("教学示意");
        expect(ZANGFU_DISCLAIMER).toContain("不等同于现代解剖器官");
    });
});

describe("camera poses and SVG projection", () => {
    test("front and back presets are mirrored across the body", () => {
        const front = getCameraPose("front");
        const back = getCameraPose("back");
        const side = getCameraPose("side");
        expect(front.target).toEqual([...CAMERA_TARGET]);
        expect(back.target).toEqual([...CAMERA_TARGET]);
        expect(front.position[2]).toBeGreaterThan(0);
        expect(back.position[2]).toBe(-front.position[2]);
        expect(back.position[0]).toBe(front.position[0]);
        expect(side.position[0]).toBeGreaterThan(0);
        expect(side.position[2]).toBe(0);
        expect(front.position).not.toBe(BODY_CAMERA_PRESETS.front);
    });

    test("zangfu camera poses use their own torso target", () => {
        const pose = getCameraPose("front", "zangfu");
        expect(pose.target).toEqual([...ZANGFU_CAMERA_TARGET]);
        expect(pose.position[2]).toBeLessThan(
            getCameraPose("front", "meridian").position[2],
        );
        const back = getCameraPose("back", "zangfu");
        expect(back.position[2]).toBe(-ZANGFU_CAMERA_PRESETS.front[2]);
    });

    test("projectSvg mirrors x for the back view and inverts height", () => {
        const front = projectSvg([0.2, 3, 0.1], "front");
        const back = projectSvg([0.2, 3, 0.1], "back");
        expect(front.x).toBe(150 + 0.2 * 105);
        expect(back.x).toBe(150 - 0.2 * 105);
        expect(front.y).toBe(400 - 3 * 105);
        expect(back.y).toBe(front.y);
        expect(projectSvg([0, 0, 0]).y).toBe(400);
    });
});

describe("search and filters", () => {
    test("normalizeSearch strips diacritics and spacing", () => {
        expect(normalizeSearch("Lièquē")).toBe("lieque");
        expect(normalizeSearch(" ST 36 ")).toBe("st36");
    });

    test("search matches name, pinyin, code, meridian and region", () => {
        expect(searchAcupoints(ACUPOINTS, "")).toHaveLength(32);
        expect(searchAcupoints(ACUPOINTS, "列缺").map((p) => p.id)).toEqual([
            "LU7",
        ]);
        expect(searchAcupoints(ACUPOINTS, "lieque").map((p) => p.id)).toEqual([
            "LU7",
        ]);
        expect(searchAcupoints(ACUPOINTS, "st36").map((p) => p.id)).toEqual([
            "ST36",
        ]);
        expect(
            searchAcupoints(ACUPOINTS, "胃经", MERIDIANS).every(
                (point) => point.meridianId === "st",
            ),
        ).toBe(true);
        const lowerLimb = searchAcupoints(ACUPOINTS, "下肢", MERIDIANS);
        expect(lowerLimb.length).toBeGreaterThan(5);
        expect(lowerLimb.every((point) => point.region === "下肢")).toBe(true);
        expect(searchAcupoints(ACUPOINTS, "不存在的穴位")).toEqual([]);
    });

    test("meridian filter and combined filter work together", () => {
        expect(filterByMeridian(ACUPOINTS, "lu").map((p) => p.id)).toEqual([
            "LU7",
            "LU5",
        ]);
        expect(filterByMeridian(ACUPOINTS, null)).toHaveLength(32);
        const stomachLower = filterAcupoints(ACUPOINTS, {
            query: "下肢",
            meridianId: "st",
            meridians: MERIDIANS,
        });
        expect(stomachLower.map((p) => p.id)).toEqual(["ST36", "ST44"]);
        expect(
            filterAcupoints(ACUPOINTS, {
                query: "合谷",
                meridianId: "lu",
                meridians: MERIDIANS,
            }),
        ).toEqual([]);
    });

    test("static SVG view assignment keeps every point on one diagram", () => {
        const front = pointsForSvgView(ACUPOINTS, "front");
        const back = pointsForSvgView(ACUPOINTS, "back");
        expect(front.length + back.length).toBe(ACUPOINTS.length);
        expect(front.some((point) => point.view === "back")).toBe(false);
        expect(back.every((point) => point.view === "back")).toBe(true);
    });

    test("static SVG nearest-point picking resolves overlapping projections", () => {
        const front = pointsForSvgView(ACUPOINTS, "front");
        const li4 = ACUPOINTS.find((point) => point.id === "LI4");
        const si3 = ACUPOINTS.find((point) => point.id === "SI3");
        expect(li4).toBeDefined();
        expect(si3).toBeDefined();
        if (!li4 || !si3) return;
        const li4Pos = projectSvg(li4.position, "front");
        const si3Pos = projectSvg(si3.position, "front");
        expect(
            nearestProjectedAcupoint(front, "front", li4Pos.x, li4Pos.y)?.id,
        ).toBe("LI4");
        expect(
            nearestProjectedAcupoint(front, "front", si3Pos.x, si3Pos.y)?.id,
        ).toBe("SI3");
        expect(nearestProjectedAcupoint([], "front", 0, 0)).toBeNull();
    });

    test("hit radii shrink in dense clusters and cap for isolated points", () => {
        const radii = computeHitRadii(ACUPOINTS);
        expect(radii.LU7).toBeCloseTo(0.036, 5);
        expect(radii.GV20).toBeCloseTo(0.072, 5);
        for (const point of ACUPOINTS) {
            expect(radii[point.id]).toBeGreaterThanOrEqual(0.036);
            expect(radii[point.id]).toBeLessThanOrEqual(0.072);
        }
    });
});

describe("widget persistence helpers", () => {
    test("parseCheckedIds accepts prefixed ids, raw ids and ignores other widgets", () => {
        const parsed = parseCheckedIds(
            ["pt:LU7", "ST36", "zf:heart", "pt:LU7"],
            POINT_CHECK_PREFIX,
        );
        expect([...parsed].sort()).toEqual(["LU7", "ST36"]);
        expect(parseCheckedIds(undefined, POINT_CHECK_PREFIX).size).toBe(0);
    });

    test("countExplored only counts valid ids", () => {
        const valid = new Set(["LU7", "LU5"]);
        expect(
            countExplored(
                ["pt:LU7", "pt:LU5", "pt:NOPE", "zf:heart"],
                "pt:",
                valid,
            ),
        ).toBe(2);
        expect(countExplored(["pt:LU7"], "pt:")).toBe(1);
    });

    test("recordWidgetCheck keeps unrelated widget state and is idempotent", () => {
        const start = emptyProgress();
        start.widgets["__tcm_checklist__"] = {
            checks: ["a"],
            value: 3,
        };
        const added = recordWidgetCheck(
            start,
            ANATOMY_WIDGET_KEY,
            pointCheckId("LU7"),
            1234,
        );
        expect(added.widgets["__tcm_checklist__"]).toEqual({
            checks: ["a"],
            value: 3,
        });
        expect(added.widgets[ANATOMY_WIDGET_KEY]).toEqual({
            checks: ["pt:LU7"],
            updated: 1234,
        });
        expect(start.widgets[ANATOMY_WIDGET_KEY]).toBeUndefined();

        const again = recordWidgetCheck(
            added,
            ANATOMY_WIDGET_KEY,
            pointCheckId("LU7"),
            9999,
        );
        expect(again).toBe(added);

        const zangfu = recordWidgetCheck(
            again,
            ZANGFU_WIDGET_KEY,
            organCheckId("heart"),
            2000,
        );
        expect(zangfu.widgets[ANATOMY_WIDGET_KEY]).toEqual({
            checks: ["pt:LU7"],
            updated: 1234,
        });
        expect(zangfu.widgets[ZANGFU_WIDGET_KEY]?.checks).toEqual(["zf:heart"]);
    });

    test("recordWidgetCheck preserves extra fields on the same widget", () => {
        const start = emptyProgress();
        start.widgets[ANATOMY_WIDGET_KEY] = {
            checks: ["pt:LU7"],
            step: 2,
            done: 1,
        };
        const next = recordWidgetCheck(
            start,
            ANATOMY_WIDGET_KEY,
            pointCheckId("LU5"),
            50,
        );
        expect(next.widgets[ANATOMY_WIDGET_KEY]).toEqual({
            checks: ["pt:LU7", "pt:LU5"],
            step: 2,
            done: 1,
            updated: 50,
        });
    });

    test("recordWidgetCheck treats a legacy raw id as already visited", () => {
        const start = emptyProgress();
        start.widgets[ANATOMY_WIDGET_KEY] = { checks: ["LU7"] };
        const next = recordWidgetCheck(
            start,
            ANATOMY_WIDGET_KEY,
            pointCheckId("LU7"),
            50,
        );
        expect(next).toBe(start);
    });
});
