import type { Progress } from "../../../types";
import type { Acupoint, Meridian, OrganId, Vec3 } from "./data";

/** 两个探索模式与页面标题 */
export type AnatomyMode = "meridian" | "zangfu";

export const MODE_LABELS: Record<AnatomyMode, string> = {
    meridian: "经络穴位",
    zangfu: "藏象脏腑",
};

export const MODE_TITLES: Record<AnatomyMode, string> = {
    meridian: "3D 经络与穴位",
    zangfu: "3D 藏象脏腑",
};

export const MODE_SUBTITLES: Record<AnatomyMode, string> = {
    meridian: "十四经脉 · 32 个常用穴位 · 教学示意",
    zangfu: "五脏六腑 · 中医功能与现代解剖对照",
};

/** 3D 视角 */
export type SceneView = "front" | "back" | "side";

export const SCENE_VIEWS: SceneView[] = ["front", "back", "side"];

export const VIEW_LABELS: Record<SceneView, string> = {
    front: "正面",
    back: "背面",
    side: "侧面",
};

export const CAMERA_TARGET: Vec3 = [0, 1.8, 0];

/** 经络穴位模式：完整人体取景 */
export const BODY_CAMERA_PRESETS: Record<SceneView, Vec3> = {
    front: [0, 1.95, 6.4],
    back: [0, 1.95, -6.4],
    side: [6.4, 1.95, 0],
};

export const ZANGFU_CAMERA_TARGET: Vec3 = [0, 2.05, 0];

/** 藏象模式：略靠近躯干，让脏腑更清楚 */
export const ZANGFU_CAMERA_PRESETS: Record<SceneView, Vec3> = {
    front: [0, 2.15, 5.2],
    back: [0, 2.15, -5.2],
    side: [5.2, 2.15, 0],
};

export type CameraPose = {
    position: Vec3;
    target: Vec3;
};

export function getCameraPose(
    view: SceneView,
    mode: AnatomyMode = "meridian",
): CameraPose {
    if (mode === "zangfu") {
        return {
            position: [...ZANGFU_CAMERA_PRESETS[view]],
            target: [...ZANGFU_CAMERA_TARGET],
        };
    }
    return {
        position: [...BODY_CAMERA_PRESETS[view]],
        target: [...CAMERA_TARGET],
    };
}

/** 静态 SVG 示意图的坐标映射（viewBox 300 × 420） */
export const SVG_VIEWBOX = {
    width: 300,
    height: 420,
    centerX: 150,
    floorY: 400,
    scale: 105,
} as const;

export type SvgView = "front" | "back";

export type SvgPoint = {
    x: number;
    y: number;
};

export function projectSvg(position: Vec3, view: SvgView = "front"): SvgPoint {
    const sign = view === "back" ? -1 : 1;
    return {
        x: SVG_VIEWBOX.centerX + sign * position[0] * SVG_VIEWBOX.scale,
        y: SVG_VIEWBOX.floorY - position[1] * SVG_VIEWBOX.scale,
    };
}

/** 搜索：去重音、忽略大小写与空格，拼音可打 lieque / Lièquē */
export function normalizeSearch(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, "");
}

function meridianFields(
    point: Acupoint,
    meridians: readonly Meridian[],
): string[] {
    const meridian = meridians.find((item) => item.id === point.meridianId);
    return [
        point.meridian,
        point.meridianId,
        meridian?.name ?? "",
        meridian?.short ?? "",
        meridian?.organ ?? "",
    ];
}

export function matchesAcupointQuery(
    point: Acupoint,
    query: string,
    meridians: readonly Meridian[] = [],
): boolean {
    const needle = normalizeSearch(query);
    if (!needle) return true;
    const fields = [
        point.name,
        point.pinyin,
        point.code,
        point.region,
        ...meridianFields(point, meridians),
    ];
    return fields.some((field) => normalizeSearch(field).includes(needle));
}

export function searchAcupoints(
    points: readonly Acupoint[],
    query: string,
    meridians: readonly Meridian[] = [],
): Acupoint[] {
    if (!normalizeSearch(query)) return [...points];
    return points.filter((point) =>
        matchesAcupointQuery(point, query, meridians),
    );
}

export function filterByMeridian(
    points: readonly Acupoint[],
    meridianId: string | null,
): Acupoint[] {
    if (!meridianId) return [...points];
    return points.filter((point) => point.meridianId === meridianId);
}

export type AcupointFilter = {
    query?: string;
    meridianId?: string | null;
    meridians?: readonly Meridian[];
};

export function filterAcupoints(
    points: readonly Acupoint[],
    filter: AcupointFilter,
): Acupoint[] {
    const query = filter.query ?? "";
    const meridianId = filter.meridianId ?? null;
    const meridians = filter.meridians ?? [];
    return points.filter(
        (point) =>
            (!meridianId || point.meridianId === meridianId) &&
            matchesAcupointQuery(point, query, meridians),
    );
}

/** 静态图分配：背面视角穴位画在背面图，其余画在正面图 */
export function pointsForSvgView(
    points: readonly Acupoint[],
    view: SvgView,
): Acupoint[] {
    return points.filter((point) =>
        view === "back" ? point.view === "back" : point.view !== "back",
    );
}

/**
 * 2D 投影里穴位可能重叠（例如腕部 LU7 / PC6 / SJ5），点击时按屏幕坐标
 * 取最近的穴位，保证点在哪个穴位中心就选中哪个。
 */
export function nearestProjectedAcupoint(
    points: readonly Acupoint[],
    view: SvgView,
    x: number,
    y: number,
): Acupoint | null {
    let nearest: Acupoint | null = null;
    let best = Number.POSITIVE_INFINITY;
    for (const point of points) {
        const projected = projectSvg(point.position, view);
        const distance = Math.hypot(projected.x - x, projected.y - y);
        if (distance < best) {
            best = distance;
            nearest = point;
        }
    }
    return nearest;
}

function distance3(a: Vec3, b: Vec3): number {
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    const dz = a[2] - b[2];
    return Math.hypot(dx, dy, dz);
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/**
 * 每个穴位的可点击半径：按最近邻距离缩放，避免腕部等密集穴位互相遮挡，
 * 同时让孤立穴位拥有更大的触控热区。
 */
export function computeHitRadii(
    points: readonly Acupoint[],
    min = 0.036,
    max = 0.072,
): Record<string, number> {
    const radii: Record<string, number> = {};
    for (const point of points) {
        let nearest = Number.POSITIVE_INFINITY;
        for (const other of points) {
            if (other.id === point.id) continue;
            nearest = Math.min(
                nearest,
                distance3(point.position, other.position),
            );
        }
        const radius = Number.isFinite(nearest)
            ? clamp(nearest * 0.45, min, max)
            : max;
        radii[point.id] = radius;
    }
    return radii;
}

export const ANATOMY_WIDGET_KEY = "__tcm_anatomy__";
export const ZANGFU_WIDGET_KEY = "__tcm_zangfu__";
export const POINT_CHECK_PREFIX = "pt:";
export const ORGAN_CHECK_PREFIX = "zf:";

export function pointCheckId(pointId: string): string {
    return `${POINT_CHECK_PREFIX}${pointId}`;
}

export function organCheckId(organId: OrganId): string {
    return `${ORGAN_CHECK_PREFIX}${organId}`;
}

/**
 * 从 widget.checks 解析已探索 id。兼容带前缀的新格式（pt:LU7）与历史纯 id。
 */
export function parseCheckedIds(
    checks: readonly string[] | undefined,
    prefix: string,
): Set<string> {
    const ids = new Set<string>();
    for (const raw of checks ?? []) {
        if (raw.startsWith(prefix)) {
            ids.add(raw.slice(prefix.length));
        } else if (!raw.includes(":")) {
            ids.add(raw);
        }
    }
    return ids;
}

export function countExplored(
    checks: readonly string[] | undefined,
    prefix: string,
    validIds?: ReadonlySet<string>,
): number {
    const ids = parseCheckedIds(checks, prefix);
    if (!validIds) return ids.size;
    let count = 0;
    for (const id of ids) {
        if (validIds.has(id)) count += 1;
    }
    return count;
}

/**
 * 只更新目标 widget 的 checks，保留其它 widget 与同一 widget 的其它字段。
 * 已探索过则返回原对象，避免无意义的保存。
 */
export function recordWidgetCheck(
    current: Progress,
    widgetKey: string,
    check: string,
    now = Date.now(),
): Progress {
    const existing = current.widgets?.[widgetKey];
    const checks = existing?.checks ?? [];
    const separator = check.indexOf(":");
    const raw = separator >= 0 ? check.slice(separator + 1) : check;
    if (checks.includes(check) || checks.includes(raw)) return current;

    return {
        ...current,
        widgets: {
            ...(current.widgets ?? {}),
            [widgetKey]: {
                ...(existing ?? {}),
                checks: [...checks, check],
                updated: now,
            },
        },
    };
}
