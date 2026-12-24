import { Link } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";

import type { Card } from "../../types";
import { useStudy } from "../StudyContext";
import { WIDGETS } from "../widgets/registry";
import "@/app/study/tcm.css";

const TcmAnatomyGame = lazy(
    () => import("@/app/study/games/tcm/anatomy/TcmAnatomyGame"),
);

type VisualCategory = "basic" | "nursing" | "technique" | "acupoint";

type VisualMeta = {
    demo: string;
    title: string;
    desc: string;
    category: VisualCategory;
    icon: string;
};

const VISUALS: VisualMeta[] = [
    {
        demo: "tcm-yinyang",
        title: "阴阳消长与转化",
        desc: "拖动阴阳比例，观察太极图与四时/昼夜变化。",
        category: "basic",
        icon: "☯️",
    },
    {
        demo: "tcm-five-elements",
        title: "五行相生相克",
        desc: "点击五行节点，分别查看相生与相克循环。",
        category: "basic",
        icon: "🌳",
    },
    {
        demo: "tcm-qi-blood",
        title: "气血津液关系",
        desc: "动画演示气为血之帅、血为气之母。",
        category: "basic",
        icon: "🩸",
    },
    {
        demo: "tcm-zangxiang",
        title: "藏象五脏六腑",
        desc: "点击脏腑，对照中医功能与现代解剖概念。",
        category: "basic",
        icon: "🫀",
    },
    {
        demo: "tcm-meridian",
        title: "十二经脉流注",
        desc: "按顺序播放十二经脉流注与走向。",
        category: "basic",
        icon: "🧭",
    },
    {
        demo: "tcm-four-diagnosis",
        title: "四诊：望闻问切",
        desc: "逐步播放四诊要点与护理观察示例。",
        category: "basic",
        icon: "🔍",
    },
    {
        demo: "tcm-eight-principles",
        title: "八纲辨证",
        desc: "表里、寒热、虚实、阴阳互动分类。",
        category: "basic",
        icon: "⚖️",
    },
    {
        demo: "tcm-constitution",
        title: "九种体质辨识",
        desc: "选择体质类型查看特征与调护方向。",
        category: "nursing",
        icon: "🧬",
    },
    {
        demo: "tcm-emotion",
        title: "情志护理",
        desc: "选择临床情境，查看沟通与情志护理思路。",
        category: "nursing",
        icon: "💬",
    },
    {
        demo: "tcm-diet",
        title: "食疗原则与宜忌",
        desc: "按证型/体质查看一般饮食方向与注意。",
        category: "nursing",
        icon: "🥣",
    },
    {
        demo: "tcm-herb-safety",
        title: "中药服药与安全",
        desc: "点击风险情境，查看中西药相互作用提示。",
        category: "nursing",
        icon: "💊",
    },
    {
        demo: "tcm-moxibustion",
        title: "艾灸原理与安全",
        desc: "切换灸法，观察距离、热感与防烫伤要点。",
        category: "technique",
        icon: "🔥",
    },
    {
        demo: "tcm-cupping",
        title: "拔罐负压原理",
        desc: "剖面动画 + 安全情境判断。",
        category: "technique",
        icon: "🫙",
    },
    {
        demo: "tcm-scraping",
        title: "刮痧方向与操作",
        desc: "正确与错误刮痧手法对比。",
        category: "technique",
        icon: "🪶",
    },
    {
        demo: "tcm-ear",
        title: "耳穴压豆",
        desc: "点击耳廓穴位，查看按压与留置注意。",
        category: "technique",
        icon: "👂",
    },
    {
        demo: "tcm-massage",
        title: "穴位按摩基本手法",
        desc: "认识按、摩、推、揉、拿、点六法。",
        category: "technique",
        icon: "🤲",
    },
    {
        demo: "tcm-acupoint",
        title: "常用穴位定位",
        desc: "点击穴位或做定位小测。",
        category: "acupoint",
        icon: "📍",
    },
];

const CATEGORY_LABEL: Record<VisualCategory | "all", string> = {
    all: "全部",
    basic: "基础理论",
    nursing: "护理基础",
    technique: "护理技术",
    acupoint: "穴位",
};

const CATEGORIES: (VisualCategory | "all")[] = [
    "all",
    "basic",
    "nursing",
    "technique",
    "acupoint",
];

function dummyCard(demo: string, title: string): Card {
    return {
        id: `tcm-visual-${demo}`,
        m: "",
        t: title,
        tag: "核心",
    };
}

export default function TcmVisualCenter() {
    const { subject } = useStudy();
    const [category, setCategory] = useState<VisualCategory | "all">("all");
    const [active, setActive] = useState<string>("tcm-yinyang");
    const [mode3d, setMode3d] = useState<"meridian" | "zangfu">("meridian");

    const filtered = VISUALS.filter(
        (item) => category === "all" || item.category === category,
    );
    const activeMeta =
        VISUALS.find((item) => item.demo === active) ?? VISUALS[0];
    const Widget = WIDGETS[activeMeta.demo];
    const matchedCard = subject.cards.find(
        (card) => card.demo === activeMeta.demo,
    );
    const card = matchedCard ?? dummyCard(activeMeta.demo, activeMeta.title);

    return (
        <div className="tcm-visual">
            <div className="st-card tcm-visual-hero">
                <div className="tcm-plan-kicker">VISUAL LEARNING CENTER</div>
                <div className="text-[19px] font-extrabold">视觉学习中心</div>
                <div className="st-tiny mt-1">
                    用动画 SVG、互动模型和可旋转 3D
                    人体把抽象的中医概念变成看得见的图。所有动画均为概念示意，不是字面生理机制；
                    3D
                    人体与穴位位置为教学示意，不能替代教材定位与临床操作规范。
                </div>
            </div>

            <div
                className="tcm-visual-tabs"
                role="tablist"
                aria-label="视觉分类"
            >
                {CATEGORIES.map((item) => (
                    <button
                        key={item}
                        type="button"
                        role="tab"
                        aria-selected={category === item}
                        className={category === item ? "on" : ""}
                        onClick={() => {
                            setCategory(item);
                            const first = VISUALS.find(
                                (visual) =>
                                    item === "all" || visual.category === item,
                            );
                            if (first) setActive(first.demo);
                        }}
                    >
                        {CATEGORY_LABEL[item]}
                    </button>
                ))}
            </div>

            <div className="st-sec">互动动画与图示（{filtered.length}）</div>
            <div className="tcm-visual-grid">
                {filtered.map((item) => (
                    <button
                        key={item.demo}
                        type="button"
                        className={`tcm-visual-tile ${active === item.demo ? "on" : ""}`}
                        onClick={() => setActive(item.demo)}
                        aria-pressed={active === item.demo}
                    >
                        <span className="tcm-visual-icon" aria-hidden="true">
                            {item.icon}
                        </span>
                        <b>{item.title}</b>
                        <span>{item.desc}</span>
                    </button>
                ))}
            </div>

            <div className="tcm-visual-stage">
                <div className="st-between" style={{ marginBottom: 8 }}>
                    <div>
                        <div className="text-[14px] font-extrabold">
                            {activeMeta.icon} {activeMeta.title}
                        </div>
                        <div className="st-tiny">{activeMeta.desc}</div>
                    </div>
                    <span className="st-chip b">可交互</span>
                </div>
                <Suspense
                    fallback={
                        <div className="st-tiny tcm-visual-loading">
                            互动加载中…
                        </div>
                    }
                >
                    {Widget ? (
                        <Widget card={card} />
                    ) : (
                        <div className="st-tiny">
                            该演示暂未加载，请稍后重试。
                        </div>
                    )}
                </Suspense>
            </div>

            <div className="st-sec">3D 互动模型</div>
            <div className="st-card">
                <div className="st-between">
                    <div>
                        <div className="text-[14px] font-extrabold">
                            🧭 3D 人体经络与穴位 / 藏象脏腑
                        </div>
                        <div className="st-tiny mt-1">
                            可旋转、缩放、切换正面/背面/侧面；点击穴位或脏腑查看说明。
                            3D 模型为示意，WebGL 不可用时会自动显示静态示意图。
                        </div>
                    </div>
                    <Link
                        to="/study/$subjectId/$section"
                        params={{
                            subjectId: subject.id,
                            section: "games",
                        }}
                        search={{
                            game:
                                mode3d === "meridian"
                                    ? "tcm-anatomy"
                                    : "tcm-zangfu",
                        }}
                        className="st-btn sm line"
                    >
                        全屏打开 ↗
                    </Link>
                </div>
                <div className="tcm-visual-tabs" style={{ marginTop: 12 }}>
                    <button
                        type="button"
                        className={mode3d === "meridian" ? "on" : ""}
                        onClick={() => setMode3d("meridian")}
                    >
                        经络与穴位
                    </button>
                    <button
                        type="button"
                        className={mode3d === "zangfu" ? "on" : ""}
                        onClick={() => setMode3d("zangfu")}
                    >
                        藏象脏腑
                    </button>
                </div>
                <div className="tcm-visual-3d">
                    <Suspense
                        fallback={
                            <div className="st-tiny tcm-visual-loading">
                                3D 模型加载中…
                            </div>
                        }
                    >
                        <TcmAnatomyGame mode={mode3d} embedded />
                    </Suspense>
                </div>
            </div>

            <div className="st-card">
                <div className="st-between">
                    <div>
                        <div className="text-[13px] font-extrabold">
                            🎮 五行生克互动游戏
                        </div>
                        <div className="st-tiny mt-1">
                            拖拽排列相生、相克循环，并完成关系速答。
                        </div>
                    </div>
                    <Link
                        to="/study/$subjectId/$section"
                        params={{
                            subjectId: subject.id,
                            section: "games",
                        }}
                        search={{ game: "tcm-five" }}
                        className="st-btn sm line"
                    >
                        去玩 →
                    </Link>
                </div>
            </div>
        </div>
    );
}
