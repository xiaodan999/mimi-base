import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import AiPanel from "@/app/ai/AiPanel";
import AiCoachCard from "@/app/study/ai/AiCoachCard";
import { weekKey, WEEKLY_CHIPS, weeklyMessages } from "@/app/study/ai/prompts";
import { sprintPlanMessages } from "@/app/study/ai/study";
import { useCurrentUser } from "@/lib/auth";

import "@/app/study/tcm.css";

import {
    cardStats,
    dailyTaskStatus,
    dayKey,
    daysLeft,
    questionStats,
    streakDays,
} from "../engine";
import { starText } from "../lib";
import { useStudy } from "./StudyContext";

export default function SubjectHome() {
    const user = useCurrentUser();
    const { subject, progress } = useStudy();
    const [weeklyOpen, setWeeklyOpen] = useState(false);
    const [sprintOpen, setSprintOpen] = useState(false);
    const cards = cardStats(subject, progress);
    const questions = questionStats(progress);
    const left = daysLeft(subject.examDate);
    const streak = streakDays(progress);
    const ward = progress.games?.["ward-hazard"];
    const dailyTasks = dailyTaskStatus(progress);
    const dailyDone = dailyTasks.filter((task) => task.done).length;
    const lastExam = progress.exams.at(-1);
    const weeklyPrompt = useMemo(
        () => weeklyMessages(subject, progress),
        [subject, progress],
    );
    const weeklyCacheKey = `weekly:v1:${user.id}:${subject.id}:${weekKey()}`;
    const sprintPrompt = useMemo(() => {
        const wrongByModule = new Map<string, number>();
        for (const id of Object.keys(progress.wrong)) {
            const item = subject.bank.find((entry) => entry.id === id);
            if (!item) continue;
            wrongByModule.set(item.m, (wrongByModule.get(item.m) ?? 0) + 1);
        }

        return sprintPlanMessages({
            subjectTitle: subject.title,
            daysLeft: left,
            streak,
            wrongCount: Object.keys(progress.wrong).length,
            modules: subject.modules.map((mod) => {
                const list = subject.cards.filter((card) => card.m === mod.id);
                return {
                    name: mod.name,
                    known: list.filter((card) => progress.cards[card.id]?.k)
                        .length,
                    total: list.length,
                    wrong: wrongByModule.get(mod.id) ?? 0,
                };
            }),
        });
    }, [left, progress, streak, subject]);
    const sprintCacheKey = `sprint:v1:${user.id}:${subject.id}:${dayKey()}:${cards.percent}:${Object.keys(progress.wrong).length}`;
    const features = new Set(subject.features ?? []);
    const hasTcmFeatures = features.size > 0;

    return (
        <div>
            <div className="hero">
                <div className="hero-dday">
                    {left === null
                        ? "长期学习"
                        : left > 0
                          ? `距 ${new Date(subject.examDate!).getMonth() + 1} 月 ${new Date(subject.examDate!).getDate()} 日考试还有`
                          : "考试日到了"}
                </div>
                <div className="hero-num">
                    {left === null ? (
                        "随时"
                    ) : left > 0 ? (
                        <>
                            {left}
                            <small>天</small>
                        </>
                    ) : (
                        "今天"
                    )}
                </div>
                <div className="hero-ttl">{subject.subtitle}</div>
                <div className="hero-bar">
                    <i style={{ width: `${cards.percent}%` }} />
                </div>
                <div className="hero-meta">
                    <span>
                        掌握 {cards.known}/{cards.total} · 互动 {cards.played}
                    </span>
                    <span>
                        已练 {questions.done} 题 · 正确率 {questions.accuracy}%
                    </span>
                    <span>连续 {streak} 天</span>
                    {lastExam && <span>最近模考 {lastExam.score} 分</span>}
                </div>
            </div>

            <div className="st-sec">AI 学习搭子</div>
            <AiCoachCard subject={subject} progress={progress} />

            <div className="st-card">
                <div className="st-between">
                    <div>
                        <div className="text-[13px] font-extrabold">
                            📊 本周学习周报
                        </div>
                        <div className="st-tiny">
                            用真实数据写一份有温度的复盘
                        </div>
                    </div>
                    <button
                        className="st-btn sm line"
                        onClick={() => {
                            setWeeklyOpen(true);
                        }}
                    >
                        生成周报
                    </button>
                </div>
            </div>

            <div className="st-sec">快速开始</div>
            <div className="quick-grid">
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "quiz" }}
                    search={{ quick: 1 }}
                    className="quick"
                >
                    <b>🎯 5 分钟快刷</b>
                    <span>10 道混合题，通勤路上就能做完</span>
                </Link>
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "wrong" }}
                    className="quick"
                >
                    <b>🔁 错题复习</b>
                    <span>
                        {Object.keys(progress.wrong).length
                            ? `${Object.keys(progress.wrong).length} 道待复习`
                            : "还没有错题，先去做几道"}
                    </span>
                </Link>
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "games" }}
                    className="quick"
                >
                    <b>🎮 {hasTcmFeatures ? "互动实战" : "3D 实战"}</b>
                    <span>
                        {hasTcmFeatures
                            ? "3D 经络 · 艾灸耳穴 · 五行生克 · 辨证模拟"
                            : ward
                              ? `${starText(ward.stars)} 最佳 ${ward.best} 分`
                              : "夜巡病房，找出 8 处安全隐患"}
                    </span>
                </Link>
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "exam" }}
                    className="quick"
                >
                    <b>⏱️ 模拟考</b>
                    <span>计时交卷，提前适应考试节奏</span>
                </Link>
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "memo" }}
                    className="quick"
                >
                    <b>🧠 {hasTcmFeatures ? "考前冲刺手册" : "口诀大全"}</b>
                    <span>考前 10 分钟，只看这一页</span>
                </Link>
                {features.has("visual") && (
                    <Link
                        to="/study/$subjectId/$section"
                        params={{ subjectId: subject.id, section: "visual" }}
                        className="quick"
                    >
                        <b>🎨 视觉学习中心</b>
                        <span>动画 SVG · 3D 经络穴位 · 五行模型</span>
                    </Link>
                )}
                {features.has("flashcards") && (
                    <Link
                        to="/study/$subjectId/$section"
                        params={{
                            subjectId: subject.id,
                            section: "flashcards",
                        }}
                        className="quick"
                    >
                        <b>🃏 互动闪卡</b>
                        <span>点击翻面 · 分类筛选 · 间隔重复</span>
                    </Link>
                )}
                {features.has("plan") && (
                    <Link
                        to="/study/$subjectId/$section"
                        params={{ subjectId: subject.id, section: "plan" }}
                        className="quick"
                    >
                        <b>🗓️ 备考计划</b>
                        <span>从今天排到考试日 · 可调每日时长</span>
                    </Link>
                )}
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "terms" }}
                    className="quick"
                >
                    <b>📖 背名解</b>
                    <span>滑动翻面 · 关键词自测</span>
                </Link>
            </div>

            <div className="st-sec">
                今日任务（{dailyDone}/{dailyTasks.length}）
            </div>
            <div className="st-card">
                {dailyTasks.map((task) => (
                    <div
                        key={task.id}
                        className="st-between"
                        style={{ padding: "6px 0", gap: 10 }}
                    >
                        <span className="text-[12.5px] font-bold">
                            {task.done ? "✅" : "○"} {task.label}
                        </span>
                        <div className="qprog" style={{ width: 96 }}>
                            <i
                                style={{
                                    width: `${Math.min(
                                        100,
                                        Math.round(
                                            (task.n / task.target) * 100,
                                        ),
                                    )}%`,
                                }}
                            />
                        </div>
                        <span className="st-tiny tabular-nums">
                            {Math.min(task.n, task.target)}/{task.target}
                            {task.unit}
                        </span>
                    </div>
                ))}
            </div>

            <div className="st-sec">知识模块</div>
            <div className="mod-grid">
                {subject.modules.map((mod) => {
                    const list = subject.cards.filter((c) => c.m === mod.id);
                    const known = list.filter(
                        (c) => progress.cards[c.id]?.k,
                    ).length;
                    return (
                        <Link
                            key={mod.id}
                            to="/study/$subjectId/$section"
                            params={{
                                subjectId: subject.id,
                                section: "cards",
                            }}
                            search={{ m: mod.id }}
                            className="mod"
                            style={{ "--mc": mod.c } as React.CSSProperties}
                        >
                            <span className="glow" />
                            <div className="mod-ic">{mod.icon}</div>
                            <div className="mod-t">{mod.name}</div>
                            <div className="mod-s">{mod.desc}</div>
                            <div className="mod-ring">
                                {known}/{list.length}
                            </div>
                        </Link>
                    );
                })}
            </div>

            <div className="st-card mt-4">
                <div className="st-between">
                    <div className="text-[13px] font-extrabold">
                        📌 复习建议
                    </div>
                    <button
                        className="st-btn sm line"
                        onClick={() => {
                            setSprintOpen(true);
                        }}
                    >
                        AI 排冲刺
                    </button>
                </div>
                <div className="st-tiny mt-1">
                    {left !== null && left > 7
                        ? `还剩 ${left} 天：前 6 天过知识卡 + 分题型刷题，中间几天做模拟考，最后 2 天只看口诀和错题。每天 20 分钟比考前突击有效。`
                        : left !== null && left > 0
                          ? `只剩 ${left} 天了：优先刷模拟考和错题本，知识卡只看标「高频」「易错」的。`
                          : "按自己的节奏来：先过一遍知识卡，再分题型刷题，最后用模拟考查漏。"}
                </div>
            </div>

            {subject.scopeNote && (
                <div className="st-card tcm-scope-note">
                    <div className="text-[13px] font-extrabold">
                        📚 范围说明与资料
                    </div>
                    <div className="st-tiny mt-1">{subject.scopeNote}</div>
                    {subject.references?.length ? (
                        <details className="mt-2">
                            <summary className="st-tiny cursor-pointer font-bold">
                                参考书目与复习依据（{subject.references.length}
                                ）
                            </summary>
                            <ul className="tcm-ref-list">
                                {subject.references.map((ref) => (
                                    <li key={ref.title}>
                                        <b>{ref.title}</b>
                                        <span>{ref.detail}</span>
                                    </li>
                                ))}
                            </ul>
                        </details>
                    ) : null}
                    {subject.disclaimer && (
                        <div className="trap mt-2">⚠️ {subject.disclaimer}</div>
                    )}
                </div>
            )}

            <AiPanel
                open={weeklyOpen}
                onClose={() => setWeeklyOpen(false)}
                title="本周学习周报"
                subtitle={`${subject.title} · ${weekKey()}`}
                cacheKey={weeklyCacheKey}
                messages={weeklyPrompt}
                chips={WEEKLY_CHIPS}
                intro="AI 会引用你的真实进度和错题，不会编数据。"
            />

            <AiPanel
                open={sprintOpen}
                onClose={() => setSprintOpen(false)}
                title="考前冲刺计划"
                subtitle={left === null ? "按一周排" : `还剩 ${left} 天`}
                cacheKey={sprintCacheKey}
                messages={sprintPrompt}
                chips={[
                    { label: "太满了", prompt: "每天压到 15 分钟，再排一次。" },
                    {
                        label: "只看弱项",
                        prompt: "只围绕我最弱的两个模块排。",
                    },
                    {
                        label: "考前一夜",
                        prompt: "如果只剩考前一晚，我该做什么？",
                    },
                ]}
                intro="计划会按你当前的掌握度和错题分布来排。"
            />
        </div>
    );
}
