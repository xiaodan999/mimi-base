import { Link } from "@tanstack/react-router";
import { Suspense, useState } from "react";

import type { Card } from "../../types";
import { useStudy } from "../StudyContext";
import { WIDGETS } from "../widgets/registry";
import "@/app/study/tcm.css";

type VisualMeta = {
    demo: string;
    title: string;
    desc: string;
    icon: string;
};

const VISUALS: VisualMeta[] = [
    {
        demo: "tcm-yinyang",
        title: "阴阳消长与转化",
        desc: "点四态或拖滑杆，看阴阳比例与太极变化。",
        icon: "☯️",
    },
    {
        demo: "tcm-five-elements",
        title: "五行相生相克",
        desc: "点击五行节点，分别看相生和相克。",
        icon: "🌳",
    },
    {
        demo: "tcm-qi-blood",
        title: "气血津液关系",
        desc: "动画演示气为血之帅、血为气之母。",
        icon: "🩸",
    },
    {
        demo: "tcm-zangxiang",
        title: "藏象五脏六腑",
        desc: "点击脏腑，看中医功能与现代解剖对照。",
        icon: "🫀",
    },
    {
        demo: "tcm-meridian",
        title: "十二经脉走向与流注",
        desc: "按顺序看十二经脉走向和流注次序。",
        icon: "🧭",
    },
    {
        demo: "tcm-four-diagnosis",
        title: "四诊：望闻问切",
        desc: "逐步看四诊要点和简单护理例子。",
        icon: "🔍",
    },
    {
        demo: "tcm-eight-principles",
        title: "八纲辨证",
        desc: "表里、寒热、虚实、阴阳简单分类。",
        icon: "⚖️",
    },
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
    const [active, setActive] = useState<string>("tcm-yinyang");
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
                <div className="text-[19px] font-extrabold">基础视觉演示</div>
                <div className="st-tiny mt-1">
                    用简单的动画和图示帮助你记住基础概念。所有动画都是示意，
                    不是真实生理过程，也不考深奥细节。
                </div>
            </div>

            <div className="st-sec">选择演示（{VISUALS.length}）</div>
            <div className="tcm-visual-grid">
                {VISUALS.map((item) => (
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
                            演示加载中…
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

            <div className="st-card">
                <div className="text-[13px] font-extrabold">
                    🎮 想动手练一下？
                </div>
                <div className="st-tiny mt-1">
                    三个小互动都只围绕基础内容：五行生克、3D
                    藏象脏腑、常见证型模拟。
                </div>
                <div
                    className="st-row mt-2"
                    style={{ flexWrap: "wrap", gap: 8 }}
                >
                    <Link
                        to="/study/$subjectId/$section"
                        params={{
                            subjectId: subject.id,
                            section: "games",
                        }}
                        search={{ game: "tcm-five" }}
                        className="st-btn sm line"
                    >
                        五行生克
                    </Link>
                    <Link
                        to="/study/$subjectId/$section"
                        params={{
                            subjectId: subject.id,
                            section: "games",
                        }}
                        search={{ game: "tcm-zangfu" }}
                        className="st-btn sm line"
                    >
                        3D 藏象
                    </Link>
                    <Link
                        to="/study/$subjectId/$section"
                        params={{
                            subjectId: subject.id,
                            section: "games",
                        }}
                        search={{ game: "tcm-syndrome" }}
                        className="st-btn sm line"
                    >
                        辨证模拟
                    </Link>
                </div>
            </div>
        </div>
    );
}
