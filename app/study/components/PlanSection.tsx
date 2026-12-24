import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { daysLeft } from "../engine";
import {
    buildStudyPlan,
    PLAN_MINUTES,
    type PlanDay,
    type PlanMinutes,
    type PlanTask,
} from "../schedule/study-plan";
import { useStudy } from "./StudyContext";
import "@/app/study/tcm.css";

function taskLink(task: PlanTask): {
    section: string;
    m?: string;
} {
    return {
        section: task.section,
        m: task.section === "cards" ? task.moduleId : undefined,
    };
}

function TaskRow({ task, subjectId }: { task: PlanTask; subjectId: string }) {
    const link = taskLink(task);
    return (
        <Link
            to="/study/$subjectId/$section"
            params={{ subjectId, section: link.section }}
            search={link.m ? { m: link.m } : undefined}
            className="tcm-plan-task"
        >
            <span className="tcm-plan-task-min">{task.minutes}′</span>
            <span className="min-w-0 flex-1">
                <b>{task.title}</b>
                <span>{task.detail}</span>
            </span>
            <span className="tcm-plan-go">去 →</span>
        </Link>
    );
}

function DayCard({
    day,
    subjectId,
    open,
    onToggle,
}: {
    day: PlanDay;
    subjectId: string;
    open: boolean;
    onToggle: () => void;
}) {
    const totalMinutes = day.tasks.reduce((sum, task) => sum + task.minutes, 0);
    return (
        <div
            className={`tcm-plan-day ${day.isToday ? "today" : ""} ${
                day.isExamDay ? "exam" : ""
            } ${open ? "open" : ""}`}
        >
            <button
                type="button"
                className="tcm-plan-day-head"
                onClick={onToggle}
                aria-expanded={open}
            >
                <span className="tcm-plan-date">
                    <b>{day.dateLabel}</b>
                    <small>{day.weekday}</small>
                </span>
                <span className="min-w-0 flex-1">
                    <span className="tcm-plan-day-title">
                        {day.isToday
                            ? "今天 · "
                            : day.isExamDay
                              ? "考试日 · "
                              : ""}
                        {day.phaseName}
                    </span>
                    <span className="tcm-plan-day-focus">{day.focus}</span>
                </span>
                <span className="tcm-plan-day-side">
                    <span>
                        {day.daysLeft > 0
                            ? `D-${day.daysLeft}`
                            : day.daysLeft === 0
                              ? "今天考"
                              : "已结束"}
                    </span>
                    <small>{totalMinutes} 分钟</small>
                </span>
                <span className="tcm-plan-caret" aria-hidden="true">
                    {open ? "▾" : "▸"}
                </span>
            </button>
            {open && (
                <div className="tcm-plan-day-body">
                    {day.tasks.map((task, index) => (
                        <TaskRow
                            key={`${task.kind}-${index}`}
                            task={task}
                            subjectId={subjectId}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function PlanSection() {
    const { subject, progress, update } = useStudy();
    const savedOption = Number(progress.widgets?.["__tcm_plan__"]?.option);
    const savedMinutes: PlanMinutes = (
        PLAN_MINUTES as readonly number[]
    ).includes(savedOption)
        ? (savedOption as PlanMinutes)
        : 30;
    const [openKey, setOpenKey] = useState<string | null>(null);

    const plan = useMemo(
        () =>
            buildStudyPlan({
                examDate: subject.examDate,
                minutesPerDay: savedMinutes,
                modules: subject.modules,
            }),
        [subject.examDate, subject.modules, savedMinutes],
    );
    const left = daysLeft(subject.examDate);
    const today = plan.days[0];
    const activeKey = openKey ?? today?.key ?? null;

    const setMinutes = (value: PlanMinutes) => {
        update((current) => ({
            ...current,
            widgets: {
                ...(current.widgets ?? {}),
                __tcm_plan__: {
                    ...(current.widgets?.__tcm_plan__ ?? {}),
                    option: String(value),
                    updated: Date.now(),
                },
            },
        }));
    };

    return (
        <div className="tcm-plan">
            <div className="st-card tcm-plan-hero">
                <div className="st-between">
                    <div>
                        <div className="tcm-plan-kicker">STUDY SCHEDULE</div>
                        <div className="text-[19px] font-extrabold">
                            备考计划 · {subject.title}
                        </div>
                        <div className="st-tiny mt-1">
                            {subject.examDate
                                ? `考试：${plan.examDateLabel}${
                                      plan.examTimeLabel
                                          ? ` ${plan.examTimeLabel}`
                                          : ""
                                  } · 从今天排到考试当天`
                                : "尚未设置考试日期，按一周节奏安排复习。"}
                        </div>
                    </div>
                    <div className="tcm-plan-count">
                        <b>{left === null ? "—" : left}</b>
                        <span>{left === null ? "无日期" : "距考试(天)"}</span>
                    </div>
                </div>

                <div className="tcm-plan-minutes">
                    <span className="st-tiny">每天可投入：</span>
                    {PLAN_MINUTES.map((value) => (
                        <button
                            type="button"
                            key={value}
                            className={value === savedMinutes ? "on" : ""}
                            onClick={() => setMinutes(value)}
                            aria-pressed={value === savedMinutes}
                        >
                            {value} 分钟
                        </button>
                    ))}
                </div>
                <div className="st-tiny mt-2">
                    时间少也能执行：每个任务都已拆成可在对应板块直接点开的短步骤；
                    计划会随每天打开自动滚动到“今天”。不要求一次学很久。
                </div>
            </div>

            {plan.passed && (
                <div className="st-card tcm-plan-passed">
                    <b>考试日期已过</b>
                    <div className="st-tiny mt-1">
                        这里仍保留考前冲刺建议，可用来复盘或准备下一次考试。
                    </div>
                </div>
            )}

            {plan.phases.length > 0 && (
                <>
                    <div className="st-sec">
                        五个学习阶段（闪卡复习贯穿学习日；模拟考日按剩余时间安排）
                    </div>
                    <div className="tcm-plan-phases">
                        {plan.phases.map((phase) => (
                            <div key={phase.id} className="tcm-plan-phase">
                                <div className="st-between">
                                    <b>{phase.name}</b>
                                    <span className="st-chip b">
                                        {phase.days} 天
                                    </span>
                                </div>
                                <div className="st-tiny mt-1">{phase.desc}</div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {today && (
                <div className="st-card tcm-plan-today">
                    <div className="st-between">
                        <div>
                            <div className="text-[13px] font-extrabold">
                                📌 今日安排（{today.dateLabel} {today.weekday}）
                            </div>
                            <div className="st-tiny mt-1">{today.focus}</div>
                        </div>
                        <Link
                            to="/study/$subjectId/$section"
                            params={{
                                subjectId: subject.id,
                                section: "flashcards",
                            }}
                            className="st-btn sm line"
                        >
                            去闪卡
                        </Link>
                    </div>
                    <div className="tcm-plan-day-body mt-2">
                        {today.tasks.map((task, index) => (
                            <TaskRow
                                key={`${task.kind}-${index}`}
                                task={task}
                                subjectId={subject.id}
                            />
                        ))}
                    </div>
                </div>
            )}

            <div className="st-sec">
                逐日计划（{plan.days.length} 天 · 共 {plan.totalDays} 天）
            </div>
            <div className="tcm-plan-list">
                {plan.days.map((day) => (
                    <DayCard
                        key={day.key}
                        day={day}
                        subjectId={subject.id}
                        open={activeKey === day.key}
                        onToggle={() =>
                            setOpenKey(activeKey === day.key ? "" : day.key)
                        }
                    />
                ))}
            </div>

            <div className="st-sec">最后一天策略</div>
            <div className="st-card">
                <ul className="tcm-plan-tips">
                    {plan.finalTips.map((tip, index) => (
                        <li key={index}>{tip}</li>
                    ))}
                </ul>
            </div>

            {subject.disclaimer && (
                <div className="trap mt-3">⚠️ {subject.disclaimer}</div>
            )}
        </div>
    );
}
