import { useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";

import { toast } from "@/lib/toast";

import { useStudy } from "../../../components/StudyContext";
import {
    type Acupoint,
    ACUPOINT_BY_ID,
    ACUPOINTS,
    ANATOMY_DISCLAIMER,
    type Meridian,
    MERIDIAN_BY_ID,
    MERIDIANS,
    ORGAN_BY_ID,
    ORGAN_FALLBACK_ORDER,
    ORGAN_FALLBACK_SHAPES,
    type OrganId,
    ORGANS,
    ZANGFU_DISCLAIMER,
    type ZangfuOrgan,
} from "./data";
import {
    ANATOMY_WIDGET_KEY,
    type AnatomyMode,
    countExplored,
    filterAcupoints,
    MODE_LABELS,
    MODE_SUBTITLES,
    MODE_TITLES,
    nearestProjectedAcupoint,
    ORGAN_CHECK_PREFIX,
    organCheckId,
    parseCheckedIds,
    POINT_CHECK_PREFIX,
    pointCheckId,
    pointsForSvgView,
    projectSvg,
    recordWidgetCheck,
    SCENE_VIEWS,
    type SceneView,
    SVG_VIEWBOX,
    VIEW_LABELS,
    ZANGFU_WIDGET_KEY,
} from "./logic";
import TcmBodyScene, { supportsWebGL } from "./TcmBodyScene";
import ZangfuScene from "./ZangfuScene";
import "./anatomy.css";

export type TcmAnatomyGameProps = {
    mode?: AnatomyMode;
    embedded?: boolean;
};

const POINT_IDS = new Set(ACUPOINTS.map((point) => point.id));
const ORGAN_IDS = new Set<string>(ORGANS.map((organ) => organ.id));

const POINT_SAFETY =
    "穴位位置与 3D 人体为教学示意，不能替代教材定位、体表标志触诊与临床查体；针刺、放血等须由具备资质的专业人员操作。";

export default function TcmAnatomyGame({
    mode: modeProp = "meridian",
    embedded = false,
}: TcmAnatomyGameProps) {
    const { subject, progress, update } = useStudy();
    const navigate = useNavigate();
    const [mode, setMode] = useState<AnatomyMode>(modeProp);
    const [webgl] = useState(() => supportsWebGL());

    useEffect(() => {
        setMode(modeProp);
    }, [modeProp]);

    const [query, setQuery] = useState("");
    const [meridianId, setMeridianId] = useState<string | null>(null);
    const [showMeridians, setShowMeridians] = useState(true);
    const [view, setView] = useState<SceneView>("front");
    const [viewNonce, setViewNonce] = useState(0);
    const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
    const infoRef = useRef<HTMLElement | null>(null);

    const [selectedOrganId, setSelectedOrganId] = useState<OrganId | null>(
        null,
    );
    const [zangfuView, setZangfuView] = useState<SceneView>("front");
    const [zangfuViewNonce, setZangfuViewNonce] = useState(0);

    const pointChecks = progress.widgets?.[ANATOMY_WIDGET_KEY]?.checks;
    const visitedPoints = useMemo(
        () => parseCheckedIds(pointChecks, POINT_CHECK_PREFIX),
        [pointChecks],
    );
    const visitedPointCount = useMemo(
        () => countExplored(pointChecks, POINT_CHECK_PREFIX, POINT_IDS),
        [pointChecks],
    );

    const organChecks = progress.widgets?.[ZANGFU_WIDGET_KEY]?.checks;
    const visitedOrgans = useMemo(
        () => parseCheckedIds(organChecks, ORGAN_CHECK_PREFIX),
        [organChecks],
    );
    const visitedOrganCount = useMemo(
        () => countExplored(organChecks, ORGAN_CHECK_PREFIX, ORGAN_IDS),
        [organChecks],
    );

    const selectedPoint = selectedPointId
        ? (ACUPOINT_BY_ID.get(selectedPointId) ?? null)
        : null;
    const selectedPointMeridian = selectedPoint
        ? (MERIDIAN_BY_ID.get(selectedPoint.meridianId) ?? null)
        : null;
    const selectedOrgan = selectedOrganId
        ? (ORGAN_BY_ID.get(selectedOrganId) ?? null)
        : null;

    const filteredPoints = useMemo(
        () =>
            filterAcupoints(ACUPOINTS, {
                query,
                meridianId,
                meridians: MERIDIANS,
            }),
        [query, meridianId],
    );

    const pointCountRef = useRef(visitedPointCount);
    useEffect(() => {
        const previous = pointCountRef.current;
        pointCountRef.current = visitedPointCount;
        if (
            previous + 1 === visitedPointCount &&
            visitedPointCount === ACUPOINTS.length
        ) {
            toast(`已探索全部 ${ACUPOINTS.length} 个常用穴位`);
        }
    }, [visitedPointCount]);

    const organCountRef = useRef(visitedOrganCount);
    useEffect(() => {
        const previous = organCountRef.current;
        organCountRef.current = visitedOrganCount;
        if (
            previous + 1 === visitedOrganCount &&
            visitedOrganCount === ORGANS.length
        ) {
            toast(`已探索全部 ${ORGANS.length} 个脏腑`);
        }
    }, [visitedOrganCount]);

    const exit = () => {
        void navigate({
            to: "/study/$subjectId/$section",
            params: { subjectId: subject.id, section: "games" },
            search: {},
        });
    };

    const selectPoint = (pointId: string, source: "scene" | "picker") => {
        if (!ACUPOINT_BY_ID.has(pointId)) return;
        setSelectedPointId(pointId);
        update((current) =>
            recordWidgetCheck(
                current,
                ANATOMY_WIDGET_KEY,
                pointCheckId(pointId),
            ),
        );
        if (
            source === "picker" &&
            typeof window !== "undefined" &&
            window.matchMedia("(max-width: 1023px)").matches
        ) {
            window.requestAnimationFrame(() => {
                const reduce = window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                ).matches;
                infoRef.current?.scrollIntoView({
                    behavior: reduce ? "auto" : "smooth",
                    block: "start",
                });
            });
        }
    };

    const selectOrgan = (organId: OrganId) => {
        if (!ORGAN_BY_ID.has(organId)) return;
        setSelectedOrganId(organId);
        update((current) =>
            recordWidgetCheck(
                current,
                ZANGFU_WIDGET_KEY,
                organCheckId(organId),
            ),
        );
    };

    const chooseView = (next: SceneView) => {
        setView(next);
        setViewNonce((value) => value + 1);
    };

    const chooseZangfuView = (next: SceneView) => {
        setZangfuView(next);
        setZangfuViewNonce((value) => value + 1);
    };

    return (
        <div
            className={`tcm-anat-root ${embedded ? "is-embedded" : "is-page"}`}
        >
            {!embedded && (
                <header className="tcm-anat-topbar">
                    <button
                        type="button"
                        className="tcm-anat-back"
                        onClick={exit}
                        aria-label="返回实战大厅"
                    >
                        ←
                    </button>
                    <div className="tcm-anat-title">
                        <b>{MODE_TITLES[mode]}</b>
                        <span>{MODE_SUBTITLES[mode]}</span>
                    </div>
                    <span className="tcm-anat-top-chip">教学示意</span>
                </header>
            )}

            <div className="tcm-anat-modebar">
                <div
                    className="tcm-anat-tabs"
                    role="tablist"
                    aria-label="探索模式"
                >
                    {(["meridian", "zangfu"] as const).map((item) => (
                        <button
                            key={item}
                            type="button"
                            role="tab"
                            aria-selected={mode === item}
                            className={`tcm-anat-tab ${
                                mode === item ? "on" : ""
                            }`}
                            onClick={() => setMode(item)}
                        >
                            {MODE_LABELS[item]}
                        </button>
                    ))}
                </div>
                <span
                    className="tcm-anat-progress"
                    role="status"
                    aria-live="polite"
                >
                    {mode === "meridian"
                        ? `已探索 ${visitedPointCount}/${ACUPOINTS.length}`
                        : `已探索 ${visitedOrganCount}/${ORGANS.length}`}
                </span>
            </div>

            {mode === "meridian" ? (
                <MeridianExplorer
                    webgl={webgl}
                    query={query}
                    onQueryChange={setQuery}
                    meridianId={meridianId}
                    onSelectMeridian={setMeridianId}
                    clearFilters={() => {
                        setQuery("");
                        setMeridianId(null);
                    }}
                    showMeridians={showMeridians}
                    onToggleMeridians={() =>
                        setShowMeridians((value) => !value)
                    }
                    view={view}
                    onChooseView={chooseView}
                    viewNonce={viewNonce}
                    selectedPoint={selectedPoint}
                    selectedPointId={selectedPointId}
                    selectedPointMeridian={selectedPointMeridian}
                    visitedPoints={visitedPoints}
                    visitedCount={visitedPointCount}
                    filteredPoints={filteredPoints}
                    onSelectPoint={selectPoint}
                    infoRef={infoRef}
                />
            ) : (
                <ZangfuExplorer
                    webgl={webgl}
                    view={zangfuView}
                    onChooseView={chooseZangfuView}
                    viewNonce={zangfuViewNonce}
                    selectedOrgan={selectedOrgan}
                    selectedOrganId={selectedOrganId}
                    visitedOrgans={visitedOrgans}
                    visitedCount={visitedOrganCount}
                    onSelectOrgan={selectOrgan}
                />
            )}
        </div>
    );
}

type MeridianExplorerProps = {
    webgl: boolean;
    query: string;
    onQueryChange: (value: string) => void;
    meridianId: string | null;
    onSelectMeridian: (meridianId: string | null) => void;
    clearFilters: () => void;
    showMeridians: boolean;
    onToggleMeridians: () => void;
    view: SceneView;
    onChooseView: (view: SceneView) => void;
    viewNonce: number;
    selectedPoint: Acupoint | null;
    selectedPointId: string | null;
    selectedPointMeridian: Meridian | null;
    visitedPoints: ReadonlySet<string>;
    visitedCount: number;
    filteredPoints: Acupoint[];
    onSelectPoint: (pointId: string, source: "scene" | "picker") => void;
    infoRef: RefObject<HTMLElement | null>;
};

function MeridianExplorer({
    webgl,
    query,
    onQueryChange,
    meridianId,
    onSelectMeridian,
    clearFilters,
    showMeridians,
    onToggleMeridians,
    view,
    onChooseView,
    viewNonce,
    selectedPoint,
    selectedPointId,
    selectedPointMeridian,
    visitedPoints,
    visitedCount,
    filteredPoints,
    onSelectPoint,
    infoRef,
}: MeridianExplorerProps) {
    const selectedMeridian = meridianId
        ? (MERIDIAN_BY_ID.get(meridianId) ?? null)
        : null;

    return (
        <>
            <div className="tcm-anat-layout">
                <div className="tcm-anat-view">
                    <div
                        className="tcm-anat-canvas-box"
                        role="group"
                        aria-label="3D 人体经络与穴位模型，可拖动旋转、缩放并点击穴位"
                    >
                        {webgl ? (
                            <TcmBodyScene
                                selectedPointId={selectedPointId}
                                selectedMeridianId={meridianId}
                                showMeridians={showMeridians}
                                view={view}
                                viewNonce={viewNonce}
                                onSelectPoint={(pointId) =>
                                    onSelectPoint(pointId, "scene")
                                }
                            />
                        ) : (
                            <StaticMeridianFallback
                                selectedPointId={selectedPointId}
                                selectedMeridianId={meridianId}
                                showMeridians={showMeridians}
                                onSelectPoint={(pointId) =>
                                    onSelectPoint(pointId, "scene")
                                }
                            />
                        )}
                        <div className="tcm-anat-hud">
                            <span
                                className={`tcm-anat-hud-chip ${
                                    selectedPoint ? "is-selected" : ""
                                }`}
                            >
                                {selectedPoint
                                    ? `已选：${selectedPoint.name} ${selectedPoint.code}`
                                    : "3D 经络与穴位"}
                            </span>
                            <span className="tcm-anat-hud-chip accent">
                                已探索 {visitedCount}/{ACUPOINTS.length}
                            </span>
                        </div>
                        <span className="tcm-anat-scene-hint">
                            {webgl
                                ? "拖动旋转 · 滚轮/双指缩放 · 点击穴位"
                                : "静态示意图"}
                        </span>
                    </div>

                    {!webgl && (
                        <p className="tcm-anat-webgl-note" role="status">
                            当前设备不支持 WebGL，已切换为静态示意图
                        </p>
                    )}

                    <div className="tcm-anat-toolbar">
                        {webgl ? (
                            <div
                                className="tcm-anat-viewtabs"
                                role="group"
                                aria-label="3D 视角"
                            >
                                {SCENE_VIEWS.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        className="tcm-anat-viewtab"
                                        aria-pressed={view === item}
                                        onClick={() => onChooseView(item)}
                                    >
                                        {VIEW_LABELS[item]}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <span className="tcm-anat-view-note">
                                正面 / 背面静态图
                            </span>
                        )}
                        <button
                            type="button"
                            className="tcm-anat-toggle"
                            aria-pressed={showMeridians}
                            onClick={onToggleMeridians}
                        >
                            <span
                                className="tcm-anat-toggle-track"
                                aria-hidden="true"
                            >
                                <i />
                            </span>
                            显示经络
                        </button>
                    </div>

                    <p className="tcm-anat-instruction">
                        点击 3D
                        人体上的彩色穴位点，或使用搜索与列表选择。左右为患者左右；
                        模型、经脉走向与穴位位置均为教学示意。
                    </p>
                </div>

                <section
                    className="tcm-anat-picker"
                    aria-label="穴位检索与列表"
                >
                    <div className="tcm-anat-search">
                        <Search
                            size={15}
                            className="tcm-anat-search-icon"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) =>
                                onQueryChange(event.target.value)
                            }
                            placeholder="搜索穴位 / 拼音 / 代码 / 经脉 / 部位"
                            aria-label="搜索穴位"
                            autoComplete="off"
                            spellCheck={false}
                        />
                        {query && (
                            <button
                                type="button"
                                className="tcm-anat-search-clear"
                                onClick={() => onQueryChange("")}
                                aria-label="清空搜索"
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <div className="tcm-anat-panel-block">
                        <div className="tcm-anat-block-head">
                            <h3>经脉筛选</h3>
                            <span>
                                {selectedMeridian
                                    ? `${selectedMeridian.short} · 本页 ${filteredPoints.length} 穴`
                                    : `全部 ${MERIDIANS.length} 条`}
                            </span>
                        </div>
                        <div
                            className="tcm-anat-legend"
                            role="group"
                            aria-label="按经脉筛选"
                        >
                            <button
                                type="button"
                                className={`tcm-anat-legend-chip ${
                                    meridianId === null ? "on" : ""
                                }`}
                                aria-pressed={meridianId === null}
                                onClick={() => onSelectMeridian(null)}
                            >
                                <span
                                    className="tcm-anat-legend-all"
                                    aria-hidden="true"
                                >
                                    全
                                </span>
                                全部
                            </button>
                            {MERIDIANS.map((meridian) => (
                                <button
                                    key={meridian.id}
                                    type="button"
                                    className={`tcm-anat-legend-chip ${
                                        meridianId === meridian.id ? "on" : ""
                                    }`}
                                    aria-pressed={meridianId === meridian.id}
                                    title={`${meridian.name} · ${meridian.flowDirection} · 共 ${meridian.pointCount} 穴`}
                                    onClick={() =>
                                        onSelectMeridian(
                                            meridianId === meridian.id
                                                ? null
                                                : meridian.id,
                                        )
                                    }
                                >
                                    <i
                                        style={{
                                            background: meridian.color,
                                        }}
                                        aria-hidden="true"
                                    />
                                    {meridian.short}
                                </button>
                            ))}
                        </div>
                        {selectedMeridian && (
                            <div className="tcm-anat-meridian-note">
                                <b>{selectedMeridian.name}</b>
                                <span>
                                    {selectedMeridian.yinYang}经 ·{" "}
                                    {selectedMeridian.element || "—"} ·{" "}
                                    {selectedMeridian.flowDirection} · 全经{" "}
                                    {selectedMeridian.pointCount} 穴 · 本页{" "}
                                    {filteredPoints.length} 穴
                                </span>
                                <p>{selectedMeridian.summary}</p>
                            </div>
                        )}
                    </div>

                    <div className="tcm-anat-panel-block">
                        <div className="tcm-anat-block-head">
                            <h3>穴位列表</h3>
                            <span>
                                {filteredPoints.length} / {ACUPOINTS.length}
                            </span>
                        </div>
                        {(query || meridianId) && (
                            <div className="tcm-anat-active-filters">
                                {query && (
                                    <span className="tcm-anat-filter-chip">
                                        搜索：{query}
                                    </span>
                                )}
                                {selectedMeridian && (
                                    <span className="tcm-anat-filter-chip">
                                        <i
                                            style={{
                                                background:
                                                    selectedMeridian.color,
                                            }}
                                            aria-hidden="true"
                                        />
                                        {selectedMeridian.short}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    className="tcm-anat-link-btn"
                                    onClick={clearFilters}
                                >
                                    清除筛选
                                </button>
                            </div>
                        )}

                        {filteredPoints.length === 0 ? (
                            <div className="tcm-anat-empty">
                                <b>没有匹配的穴位</b>
                                <span>
                                    试试穴位名（如
                                    足三里）、拼音（zusanli）、代码（ST36）、经脉（胃经）或部位（下肢）。
                                </span>
                                <button
                                    type="button"
                                    className="tcm-anat-link-btn"
                                    onClick={clearFilters}
                                >
                                    清除搜索与筛选
                                </button>
                            </div>
                        ) : (
                            <ul
                                className="tcm-anat-pointlist"
                                aria-label="穴位列表"
                            >
                                {filteredPoints.map((point) => {
                                    const color =
                                        MERIDIAN_BY_ID.get(point.meridianId)
                                            ?.color ?? "#38bdf8";
                                    const selected =
                                        selectedPointId === point.id;
                                    const seen = visitedPoints.has(point.id);
                                    return (
                                        <li key={point.id}>
                                            <button
                                                type="button"
                                                className={`tcm-anat-point-row ${
                                                    selected ? "on" : ""
                                                }`}
                                                style={
                                                    selected
                                                        ? {
                                                              borderColor:
                                                                  color,
                                                          }
                                                        : undefined
                                                }
                                                aria-pressed={selected}
                                                onClick={() =>
                                                    onSelectPoint(
                                                        point.id,
                                                        "picker",
                                                    )
                                                }
                                            >
                                                <i
                                                    className="tcm-anat-point-dot"
                                                    style={{
                                                        background: color,
                                                    }}
                                                    aria-hidden="true"
                                                />
                                                <span className="tcm-anat-point-code">
                                                    {point.code}
                                                </span>
                                                <span className="tcm-anat-point-name">
                                                    <b>{point.name}</b>
                                                    <small>
                                                        {point.pinyin}
                                                    </small>
                                                </span>
                                                <span className="tcm-anat-point-region">
                                                    {point.region}
                                                </span>
                                                <span
                                                    className={`tcm-anat-point-check ${
                                                        seen ? "on" : ""
                                                    }`}
                                                    aria-hidden="true"
                                                >
                                                    {seen ? "✓" : ""}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </section>

                <aside className="tcm-anat-side">
                    <PointInfoCard
                        point={selectedPoint}
                        meridian={selectedPointMeridian}
                        visited={
                            selectedPoint
                                ? visitedPoints.has(selectedPoint.id)
                                : false
                        }
                        visitedCount={visitedCount}
                        infoRef={infoRef}
                    />
                </aside>
            </div>
            <p className="tcm-anat-footer">{ANATOMY_DISCLAIMER}</p>
        </>
    );
}

type ZangfuExplorerProps = {
    webgl: boolean;
    view: SceneView;
    onChooseView: (view: SceneView) => void;
    viewNonce: number;
    selectedOrgan: ZangfuOrgan | null;
    selectedOrganId: OrganId | null;
    visitedOrgans: ReadonlySet<string>;
    visitedCount: number;
    onSelectOrgan: (organId: OrganId) => void;
};

function ZangfuExplorer({
    webgl,
    view,
    onChooseView,
    viewNonce,
    selectedOrgan,
    selectedOrganId,
    visitedOrgans,
    visitedCount,
    onSelectOrgan,
}: ZangfuExplorerProps) {
    const groups = [
        {
            label: "五脏",
            items: ORGANS.filter((organ) => organ.category === "五脏"),
        },
        {
            label: "六腑",
            items: ORGANS.filter((organ) => organ.category === "六腑"),
        },
    ];

    return (
        <>
            <div className="tcm-anat-layout is-zangfu">
                <div className="tcm-anat-view">
                    <div
                        className="tcm-anat-canvas-box"
                        role="group"
                        aria-label="3D 人体脏腑模型，可拖动旋转、缩放并点击脏腑"
                    >
                        {webgl ? (
                            <ZangfuScene
                                selectedOrganId={selectedOrganId}
                                view={view}
                                viewNonce={viewNonce}
                                onSelectOrgan={onSelectOrgan}
                            />
                        ) : (
                            <StaticZangfuFallback
                                selectedOrganId={selectedOrganId}
                                onSelectOrgan={onSelectOrgan}
                            />
                        )}
                        <div className="tcm-anat-hud">
                            <span
                                className={`tcm-anat-hud-chip ${
                                    selectedOrgan ? "is-selected" : ""
                                }`}
                            >
                                {selectedOrgan
                                    ? `已选：${selectedOrgan.name} · ${selectedOrgan.category}`
                                    : "3D 藏象脏腑"}
                            </span>
                            <span className="tcm-anat-hud-chip accent">
                                已探索 {visitedCount}/{ORGANS.length}
                            </span>
                        </div>
                        <span className="tcm-anat-scene-hint">
                            {webgl
                                ? "拖动旋转 · 滚轮/双指缩放 · 点击脏腑"
                                : "静态示意图"}
                        </span>
                    </div>

                    {!webgl && (
                        <p className="tcm-anat-webgl-note" role="status">
                            当前设备不支持 WebGL，已切换为静态示意图
                        </p>
                    )}

                    <div className="tcm-anat-toolbar">
                        {webgl ? (
                            <div
                                className="tcm-anat-viewtabs"
                                role="group"
                                aria-label="3D 视角"
                            >
                                {SCENE_VIEWS.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        className="tcm-anat-viewtab"
                                        aria-pressed={view === item}
                                        onClick={() => onChooseView(item)}
                                    >
                                        {VIEW_LABELS[item]}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <span className="tcm-anat-view-note">
                                正面静态示意图
                            </span>
                        )}
                    </div>

                    <p className="tcm-anat-instruction">
                        点击半透明人体内的脏腑，或使用右侧（移动端为下方）脏腑列表选择。
                        模型只表示相对位置与中医功能概念，不等同于真实解剖比例。
                    </p>
                </div>

                <aside className="tcm-anat-side">
                    <div className="tcm-anat-organ-panel">
                        {groups.map((group) => (
                            <div
                                key={group.label}
                                className="tcm-anat-organ-group"
                            >
                                <span className="tcm-anat-group-label">
                                    {group.label}
                                </span>
                                <div
                                    className="tcm-anat-organ-chips"
                                    role="group"
                                    aria-label={`${group.label}列表`}
                                >
                                    {group.items.map((organ) => {
                                        const on = selectedOrganId === organ.id;
                                        const seen = visitedOrgans.has(
                                            organ.id,
                                        );
                                        return (
                                            <button
                                                key={organ.id}
                                                type="button"
                                                className={`tcm-anat-organ-chip ${
                                                    on ? "on" : ""
                                                }`}
                                                style={
                                                    on
                                                        ? {
                                                              borderColor:
                                                                  organ.color,
                                                              background: `${organ.color}22`,
                                                          }
                                                        : undefined
                                                }
                                                aria-pressed={on}
                                                onClick={() =>
                                                    onSelectOrgan(organ.id)
                                                }
                                            >
                                                <i
                                                    style={{
                                                        background: organ.color,
                                                    }}
                                                    aria-hidden="true"
                                                />
                                                <span>{organ.name}</span>
                                                {seen && (
                                                    <small aria-label="已探索">
                                                        ✓
                                                    </small>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    <OrganInfoCard
                        organ={selectedOrgan}
                        visited={
                            selectedOrganId
                                ? visitedOrgans.has(selectedOrganId)
                                : false
                        }
                        visitedCount={visitedCount}
                    />
                    <p className="tcm-anat-organ-note">
                        六腑中三焦未单独建模；胆兼具六腑与奇恒之腑属性。
                    </p>
                </aside>
            </div>
            <p className="tcm-anat-footer">{ZANGFU_DISCLAIMER}</p>
        </>
    );
}

function PointInfoCard({
    point,
    meridian,
    visited,
    visitedCount,
    infoRef,
}: {
    point: Acupoint | null;
    meridian: Meridian | null;
    visited: boolean;
    visitedCount: number;
    infoRef: RefObject<HTMLElement | null>;
}) {
    if (!point) {
        return (
            <section
                ref={infoRef}
                className="tcm-anat-info is-empty"
                aria-label="穴位信息"
            >
                <div className="tcm-anat-info-empty">
                    <span className="tcm-anat-info-glyph" aria-hidden="true">
                        ◎
                    </span>
                    <b>选择一个穴位</b>
                    <p>
                        点击 3D
                        人体上的彩色穴位点，或从搜索与穴位列表中选择，查看定位、取穴提示、主治与护理注意。
                    </p>
                </div>
                <p className="tcm-anat-info-summary">
                    共 {ACUPOINTS.length} 个常用穴位 · {MERIDIANS.length} 条经脉
                    · 已探索 {visitedCount}/{ACUPOINTS.length}
                </p>
                <SafetyNote title="教学示意" text={POINT_SAFETY} />
            </section>
        );
    }

    const color = meridian?.color ?? "#38bdf8";
    return (
        <section
            ref={infoRef}
            className="tcm-anat-info"
            aria-label={`${point.name}穴位信息`}
        >
            <div className="tcm-anat-info-head">
                <span
                    className="tcm-anat-info-dot"
                    style={{ background: color }}
                    aria-hidden="true"
                />
                <div className="tcm-anat-info-title">
                    <div className="tcm-anat-info-title-row">
                        <h2>{point.name}</h2>
                        <span className="tcm-anat-code" style={{ color }}>
                            {point.code}
                        </span>
                    </div>
                    <span className="tcm-anat-pinyin">{point.pinyin}</span>
                </div>
                <span className={`tcm-anat-seen ${visited ? "on" : ""}`}>
                    {visited ? "已探索" : "待探索"}
                </span>
            </div>

            <div className="tcm-anat-info-meta">
                <span className="tcm-anat-pill">
                    <i style={{ background: color }} aria-hidden="true" />
                    {point.meridian}
                </span>
                <span className="tcm-anat-pill">{point.region}</span>
                {meridian && (
                    <span className="tcm-anat-pill subtle">
                        {meridian.yinYang}经 · {meridian.element || "—"} ·{" "}
                        {meridian.flowDirection}
                    </span>
                )}
            </div>

            <div className="tcm-anat-info-section">
                <h3>定位</h3>
                <p>{point.location}</p>
            </div>
            <div className="tcm-anat-info-section">
                <h3>取穴提示</h3>
                <p>{point.locateTip}</p>
            </div>
            <div className="tcm-anat-info-section">
                <h3>主治 / 功能</h3>
                <ul className="tcm-anat-tags">
                    {point.functions.map((item) => (
                        <li key={item}>{item}</li>
                    ))}
                </ul>
            </div>
            <div className="tcm-anat-info-section is-warn">
                <h3>注意事项</h3>
                <ul className="tcm-anat-bullets">
                    {point.precautions.map((item) => (
                        <li key={item}>{item}</li>
                    ))}
                </ul>
            </div>
            <div className="tcm-anat-info-section">
                <h3>日常护理提示</h3>
                <p>{point.care}</p>
            </div>
            <p className="tcm-anat-source">{point.source}</p>
            <SafetyNote title="教学示意" text={POINT_SAFETY} />
        </section>
    );
}

function OrganInfoCard({
    organ,
    visited,
    visitedCount,
}: {
    organ: ZangfuOrgan | null;
    visited: boolean;
    visitedCount: number;
}) {
    if (!organ) {
        return (
            <section className="tcm-anat-info is-empty" aria-label="脏腑信息">
                <div className="tcm-anat-info-empty">
                    <span className="tcm-anat-info-glyph" aria-hidden="true">
                        ◎
                    </span>
                    <b>选择一个脏腑</b>
                    <p>
                        点击 3D
                        人体内的脏腑，或从脏腑列表中选择。页面会分别说明中医功能概念与现代解剖对照，避免把藏象等同于解剖器官。
                    </p>
                </div>
                <p className="tcm-anat-info-summary">
                    共 {ORGANS.length} 个脏腑 · 已探索 {visitedCount}/
                    {ORGANS.length}
                </p>
                <SafetyNote
                    title="藏象 ≠ 解剖器官"
                    text={ZANGFU_DISCLAIMER}
                    tone="anatomy"
                />
            </section>
        );
    }

    return (
        <section className="tcm-anat-info" aria-label={`${organ.name}脏腑信息`}>
            <div className="tcm-anat-info-head">
                <span
                    className="tcm-anat-info-dot"
                    style={{ background: organ.color }}
                    aria-hidden="true"
                />
                <div className="tcm-anat-info-title">
                    <div className="tcm-anat-info-title-row">
                        <h2>{organ.name}</h2>
                        <span
                            className={`tcm-anat-cat ${
                                organ.category === "五脏" ? "is-zang" : "is-fu"
                            }`}
                        >
                            {organ.category}
                        </span>
                    </div>
                    <span className="tcm-anat-pinyin">{organ.fullName}</span>
                </div>
                <span className={`tcm-anat-seen ${visited ? "on" : ""}`}>
                    {visited ? "已探索" : "待探索"}
                </span>
            </div>

            <div className="tcm-anat-info-section">
                <h3>中医功能概念</h3>
                <ul className="tcm-anat-tags">
                    {organ.tcmFunctions.map((item) => (
                        <li key={item}>{item}</li>
                    ))}
                </ul>
                <p>{organ.tcmSummary}</p>
            </div>

            <div className="tcm-anat-info-section is-anatomy">
                <h3>现代解剖对照</h3>
                <p>{organ.anatomy}</p>
                <p className="tcm-anat-contrast">
                    <b>概念区分：</b>
                    {organ.anatomyContrast}
                </p>
            </div>

            <div className="tcm-anat-info-section">
                <h3>大致解剖位置</h3>
                <p>{organ.location}</p>
            </div>

            <div className="tcm-anat-info-section is-warn">
                <h3>示意提醒</h3>
                <p>{organ.caution}</p>
            </div>

            <SafetyNote
                title="藏象 ≠ 解剖器官"
                text={ZANGFU_DISCLAIMER}
                tone="anatomy"
            />
        </section>
    );
}

function SafetyNote({
    title,
    text,
    tone = "default",
}: {
    title: string;
    text: string;
    tone?: "default" | "anatomy";
}) {
    return (
        <div
            className={`tcm-anat-safety ${
                tone === "anatomy" ? "is-anatomy" : ""
            }`}
        >
            <b>{title}</b>
            <span>{text}</span>
        </div>
    );
}

function StaticMeridianFallback({
    selectedPointId,
    selectedMeridianId,
    showMeridians,
    onSelectPoint,
}: {
    selectedPointId: string | null;
    selectedMeridianId: string | null;
    showMeridians: boolean;
    onSelectPoint: (pointId: string) => void;
}) {
    return (
        <div
            className="tcm-anat-static"
            role="group"
            aria-label="静态经络穴位示意图"
        >
            {(["front", "back"] as const).map((side) => {
                const points = [...pointsForSvgView(ACUPOINTS, side)].sort(
                    (a, b) =>
                        Number(a.id === selectedPointId) -
                        Number(b.id === selectedPointId),
                );
                return (
                    <div key={side} className="tcm-anat-static-panel">
                        <span className="tcm-anat-static-label">
                            {side === "front" ? "正面示意" : "背面示意"}
                        </span>
                        <svg
                            viewBox={`0 0 ${SVG_VIEWBOX.width} ${SVG_VIEWBOX.height}`}
                            role="img"
                            aria-label={
                                side === "front"
                                    ? "人体正面经络穴位静态示意图"
                                    : "人体背面经络穴位静态示意图"
                            }
                        >
                            <StaticBodyOutline />
                            {showMeridians &&
                                MERIDIANS.map((meridian) => {
                                    const selected =
                                        selectedMeridianId === meridian.id;
                                    const dimmed = Boolean(
                                        selectedMeridianId && !selected,
                                    );
                                    const pointsAttr = meridian.path
                                        .map((position) => {
                                            const projected = projectSvg(
                                                position,
                                                side,
                                            );
                                            return `${projected.x.toFixed(
                                                1,
                                            )},${projected.y.toFixed(1)}`;
                                        })
                                        .join(" ");
                                    return (
                                        <polyline
                                            key={meridian.id}
                                            points={pointsAttr}
                                            fill="none"
                                            stroke={meridian.color}
                                            strokeWidth={selected ? 2.4 : 1.1}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            opacity={
                                                selected
                                                    ? 0.9
                                                    : dimmed
                                                      ? 0.08
                                                      : 0.2
                                            }
                                        />
                                    );
                                })}
                            {points.map((point) => {
                                const position = projectSvg(
                                    point.position,
                                    side,
                                );
                                const color =
                                    MERIDIAN_BY_ID.get(point.meridianId)
                                        ?.color ?? "#38bdf8";
                                const selected = point.id === selectedPointId;
                                const dimmed = Boolean(
                                    selectedMeridianId &&
                                    selectedMeridianId !== point.meridianId &&
                                    !selected,
                                );
                                return (
                                    <g
                                        key={point.id}
                                        className="tcm-anat-static-point"
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`${point.name} ${point.code}`}
                                        aria-pressed={selected}
                                        onClick={(event) => {
                                            const svg =
                                                event.currentTarget
                                                    .ownerSVGElement;
                                            let nearestId = point.id;
                                            const matrix =
                                                svg?.getScreenCTM() ?? null;
                                            if (svg && matrix) {
                                                const cursor =
                                                    svg.createSVGPoint();
                                                cursor.x = event.clientX;
                                                cursor.y = event.clientY;
                                                const user =
                                                    cursor.matrixTransform(
                                                        matrix.inverse(),
                                                    );
                                                const nearest =
                                                    nearestProjectedAcupoint(
                                                        points,
                                                        side,
                                                        user.x,
                                                        user.y,
                                                    );
                                                if (nearest) {
                                                    nearestId = nearest.id;
                                                }
                                            }
                                            onSelectPoint(nearestId);
                                        }}
                                        onKeyDown={(event) => {
                                            if (
                                                event.key === "Enter" ||
                                                event.key === " "
                                            ) {
                                                event.preventDefault();
                                                onSelectPoint(point.id);
                                            }
                                        }}
                                    >
                                        <title>
                                            {point.name}（{point.code}）
                                        </title>
                                        <circle
                                            cx={position.x}
                                            cy={position.y}
                                            r={9}
                                            fill="transparent"
                                        />
                                        {selected && (
                                            <circle
                                                cx={position.x}
                                                cy={position.y}
                                                r={10.5}
                                                fill="none"
                                                stroke="#ffffff"
                                                strokeWidth={2}
                                            />
                                        )}
                                        <circle
                                            className="tcm-anat-static-dot"
                                            cx={position.x}
                                            cy={position.y}
                                            r={selected ? 6.6 : 5.4}
                                            fill={color}
                                            stroke={
                                                selected
                                                    ? "#ffffff"
                                                    : "rgba(11,18,32,0.9)"
                                            }
                                            strokeWidth={selected ? 1.8 : 1.2}
                                            opacity={dimmed ? 0.28 : 1}
                                        />
                                    </g>
                                );
                            })}
                        </svg>
                    </div>
                );
            })}
        </div>
    );
}

function StaticZangfuFallback({
    selectedOrganId,
    onSelectOrgan,
}: {
    selectedOrganId: OrganId | null;
    onSelectOrgan: (organId: OrganId) => void;
}) {
    const scale = SVG_VIEWBOX.scale;
    const orderedOrgans = [...ORGAN_FALLBACK_ORDER].sort(
        (a, b) => Number(a === selectedOrganId) - Number(b === selectedOrganId),
    );
    return (
        <div
            className="tcm-anat-static is-zangfu"
            role="group"
            aria-label="静态脏腑示意图"
        >
            <div className="tcm-anat-static-panel">
                <span className="tcm-anat-static-label">正面示意</span>
                <svg
                    viewBox={`0 0 ${SVG_VIEWBOX.width} ${SVG_VIEWBOX.height}`}
                    role="img"
                    aria-label="人体躯干与脏腑静态示意图"
                >
                    <StaticBodyOutline />
                    {orderedOrgans.map((organId) => {
                        const organ = ORGAN_BY_ID.get(organId);
                        if (!organ) return null;
                        const shapes = ORGAN_FALLBACK_SHAPES[organId];
                        const selected = selectedOrganId === organId;
                        return (
                            <g
                                key={organId}
                                className="tcm-anat-static-organ"
                                role="button"
                                tabIndex={0}
                                aria-label={organ.name}
                                aria-pressed={selected}
                                onClick={() => onSelectOrgan(organId)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        onSelectOrgan(organId);
                                    }
                                }}
                            >
                                <title>
                                    {organ.name} · {organ.category}
                                </title>
                                {shapes.map((shape, index) => {
                                    const center = projectSvg(
                                        [shape.x, shape.y, 0],
                                        "front",
                                    );
                                    const rx = shape.rx * scale;
                                    const ry = shape.ry * scale;
                                    const transform = shape.rotate
                                        ? `rotate(${shape.rotate} ${center.x} ${center.y})`
                                        : undefined;
                                    return (
                                        <g key={index} transform={transform}>
                                            {selected && (
                                                <ellipse
                                                    cx={center.x}
                                                    cy={center.y}
                                                    rx={rx + 4}
                                                    ry={ry + 4}
                                                    fill="none"
                                                    stroke="#ffffff"
                                                    strokeWidth={1.8}
                                                    strokeDasharray="4 3"
                                                />
                                            )}
                                            <ellipse
                                                cx={center.x}
                                                cy={center.y}
                                                rx={rx}
                                                ry={ry}
                                                fill={organ.color}
                                                fillOpacity={
                                                    selected ? 0.94 : 0.76
                                                }
                                                stroke={
                                                    selected
                                                        ? "#ffffff"
                                                        : "rgba(11,18,32,0.55)"
                                                }
                                                strokeWidth={selected ? 1.6 : 1}
                                            />
                                            {index === 0 && (
                                                <text
                                                    x={center.x}
                                                    y={center.y + 3.8}
                                                    textAnchor="middle"
                                                    className="tcm-anat-static-organ-label"
                                                >
                                                    {organ.name}
                                                </text>
                                            )}
                                        </g>
                                    );
                                })}
                            </g>
                        );
                    })}
                </svg>
            </div>
        </div>
    );
}

function StaticBodyOutline() {
    const scale = SVG_VIEWBOX.scale;
    const p = (x: number, y: number) => projectSvg([x, y, 0], "front");
    const px = (value: number) => value * scale;
    const line = (
        from: { x: number; y: number },
        to: { x: number; y: number },
        width: number,
        key?: string,
    ) => {
        const outerWidth = width + 1.8;
        return (
            <g key={key}>
                <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="rgba(148,163,184,0.42)"
                    strokeWidth={outerWidth}
                    strokeLinecap="round"
                />
                <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="rgba(226,232,240,0.08)"
                    strokeWidth={width}
                    strokeLinecap="round"
                />
            </g>
        );
    };
    const pathLine = (
        points: { x: number; y: number }[],
        width: number,
        key: string,
    ) => {
        const d = points
            .map((point, index) => {
                const prefix = index === 0 ? "M" : "L";
                return `${prefix} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
            })
            .join(" ");
        return (
            <g key={key}>
                <path
                    d={d}
                    fill="none"
                    stroke="rgba(148,163,184,0.42)"
                    strokeWidth={width + 1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d={d}
                    fill="none"
                    stroke="rgba(226,232,240,0.08)"
                    strokeWidth={width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </g>
        );
    };

    const head = p(0, 3.26);
    const neckTop = p(0, 3.04);
    const neckBottom = p(0, 2.8);
    const torsoTop = p(0, 2.5);
    const torsoBottom = p(0, 1.9);
    const ground = p(0, 0);

    return (
        <g aria-hidden="true">
            <ellipse
                cx={ground.x}
                cy={ground.y}
                rx={px(0.58)}
                ry={px(0.1)}
                fill="none"
                stroke="rgba(56,189,248,0.18)"
                strokeWidth={1}
            />
            <ellipse
                cx={ground.x}
                cy={ground.y}
                rx={px(0.33)}
                ry={px(0.055)}
                fill="rgba(15,26,43,0.6)"
                stroke="rgba(34,64,93,0.7)"
                strokeWidth={1}
            />

            {[
                [-1, -0.66, 1.58],
                [1, 0.66, 1.58],
            ].map(([side, x, y]) => {
                const foot = p(x, y);
                return (
                    <ellipse
                        key={side}
                        cx={foot.x}
                        cy={foot.y}
                        rx={px(0.075)}
                        ry={px(0.045)}
                        fill="rgba(226,232,240,0.08)"
                        stroke="rgba(148,163,184,0.42)"
                        strokeWidth={1.3}
                    />
                );
            })}

            {line(p(-0.16, 1.68), p(-0.17, 0.95), px(0.215), "thigh-left")}
            {line(p(0.16, 1.68), p(0.17, 0.95), px(0.215), "thigh-right")}
            {line(p(-0.17, 0.95), p(-0.16, 0.14), px(0.145), "calf-left")}
            {line(p(0.17, 0.95), p(0.16, 0.14), px(0.145), "calf-right")}

            {line(neckTop, neckBottom, px(0.13), "neck")}
            {line(torsoTop, torsoBottom, px(0.67), "torso")}

            {pathLine(
                [
                    p(-0.32, 2.66),
                    p(-0.57, 2.2),
                    p(-0.625, 1.76),
                    p(-0.66, 1.58),
                ],
                px(0.125),
                "arm-left",
            )}
            {pathLine(
                [p(0.32, 2.66), p(0.57, 2.2), p(0.625, 1.76), p(0.66, 1.58)],
                px(0.125),
                "arm-right",
            )}

            <ellipse
                cx={head.x}
                cy={head.y}
                rx={px(0.15)}
                ry={px(0.19)}
                fill="rgba(226,232,240,0.08)"
                stroke="rgba(148,163,184,0.42)"
                strokeWidth={1.4}
            />
        </g>
    );
}
