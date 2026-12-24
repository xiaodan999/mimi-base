import type { Module } from "../types";

export type PlanPhaseId =
    "acquire" | "consolidate" | "recall" | "mock" | "final";

export type PlanTaskKind =
    | "cards"
    | "quiz"
    | "flashcards"
    | "exam"
    | "wrong"
    | "visual"
    | "memo"
    | "terms";

export type PlanTask = {
    kind: PlanTaskKind;
    title: string;
    detail: string;
    minutes: number;
    /** 点任务跳转的 section */
    section: string;
    moduleId?: string;
};

export type PlanDay = {
    /** 本地日期 YYYY-MM-DD */
    key: string;
    /** M月D日 */
    dateLabel: string;
    weekday: string;
    /** 距考试日期的日历天数；考试当天为 0，之后为负 */
    daysLeft: number;
    phase: PlanPhaseId;
    phaseName: string;
    focus: string;
    isToday: boolean;
    isExamDay: boolean;
    tasks: PlanTask[];
};

export type PlanPhaseInfo = {
    id: PlanPhaseId;
    name: string;
    days: number;
    desc: string;
};

export type StudyPlan = {
    /** 从今天到考试当天（含）的天数；考试已过时为 1 */
    totalDays: number;
    minutesPerDay: number;
    passed: boolean;
    examDateLabel: string;
    examTimeLabel: string;
    phases: PlanPhaseInfo[];
    days: PlanDay[];
    finalTips: string[];
};

export const PLAN_MINUTES = [30, 60, 90, 120] as const;
export type PlanMinutes = (typeof PLAN_MINUTES)[number];

const PHASE_NAME: Record<PlanPhaseId, string> = {
    acquire: "初始知识获取",
    consolidate: "概念巩固",
    recall: "主动回忆",
    mock: "模拟考",
    final: "考前冲刺",
};

const PHASE_DESC: Record<PlanPhaseId, string> = {
    acquire: "先建立框架：按模块过知识卡，配少量题确认概念。",
    consolidate: "用对比表与专项题把易混点拆开，错题即时标出来。",
    recall: "合上书主动提取：刷题、错题重练、背名解，结合闪卡。",
    mock: "整卷计时，练时间分配与答题卡节奏，做完逐题复盘。",
    final: "只看高频口诀、易混对比、错题和名解，不碰新难题。",
};

const DAY_MS = 86_400_000;

function dateKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseExamDate(examDate: string | undefined): Date | null {
    if (!examDate) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(examDate);
    if (!match) {
        const parsed = new Date(examDate);
        return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
    }
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function examTimeLabel(examDate: string | undefined): string {
    if (!examDate) return "";
    const match = /T(\d{2}:\d{2})/.exec(examDate);
    return match?.[1] ?? "";
}

function diffDays(a: Date, b: Date): number {
    return Math.round(
        (startOfDay(a).getTime() - startOfDay(b).getTime()) / DAY_MS,
    );
}

function splitMinutes(total: number, weights: number[]): number[] {
    if (total <= 0 || !weights.length) return weights.map(() => 0);
    const sum = weights.reduce((acc, value) => acc + value, 0) || 1;
    const raw = weights.map((weight) => (total * weight) / sum);
    const rounded = raw.map((value) =>
        value < 3 && value > 0 ? 3 : Math.round(value),
    );
    let diff = total - rounded.reduce((acc, value) => acc + value, 0);
    const order = raw
        .map((value, index) => ({ index, value }))
        .sort((x, y) => y.value - x.value);
    let cursor = 0;
    while (diff !== 0 && order.length) {
        const index = order[cursor % order.length].index;
        const step = diff > 0 ? 1 : -1;
        if (rounded[index] + step >= 0) {
            rounded[index] += step;
            diff -= step;
        }
        cursor += 1;
        if (cursor > 1000) break;
    }
    return rounded;
}

function buildTasks(
    phase: PlanPhaseId,
    minutes: number,
    mod: Module,
    isExamDay: boolean,
    isLastPrepDay: boolean,
): PlanTask[] {
    const tasks: PlanTask[] = [];
    const warm = Math.min(15, Math.max(5, Math.round(minutes * 0.15)));

    if (isExamDay) {
        const parts = splitMinutes(minutes, [0.35, 0.35, 0.3]);
        tasks.push(
            {
                kind: "memo",
                title: "考前速览：冲刺手册",
                detail: "只看一页纸口诀与易混对比，不再开新题。",
                minutes: parts[0],
                section: "memo",
            },
            {
                kind: "flashcards",
                title: "到期闪卡轻刷",
                detail: "只翻到期的核心/易错卡，保持手感。",
                minutes: parts[1],
                section: "flashcards",
            },
            {
                kind: "terms",
                title: "名解关键词过一遍",
                detail: "每个名解只回忆关键词，不逐字背。",
                minutes: parts[2],
                section: "terms",
            },
        );
        return tasks.filter((task) => task.minutes > 0);
    }

    if (isLastPrepDay) {
        const parts = splitMinutes(minutes, [0.3, 0.3, 0.25, 0.15]);
        tasks.push(
            {
                kind: "memo",
                title: "最后一次系统冲刺",
                detail: "浓缩口诀 + 高频对比表 + 常见易错点。",
                minutes: parts[0],
                section: "memo",
            },
            {
                kind: "wrong",
                title: "错题本只看不做新题",
                detail: "看题干与解析，确认“当时为什么错”。",
                minutes: parts[1],
                section: "wrong",
            },
            {
                kind: "terms",
                title: "核心名解速记",
                detail: "抽 5–8 个名解，口头说出关键词。",
                minutes: parts[2],
                section: "terms",
            },
            {
                kind: "flashcards",
                title: "到期闪卡",
                detail: "过到期卡，保持提取感。",
                minutes: parts[3],
                section: "flashcards",
            },
        );
        return tasks.filter((task) => task.minutes > 0);
    }

    if (phase === "mock") {
        const preset =
            minutes >= 90
                ? "全真卷 90 分钟"
                : minutes >= 45
                  ? "标准卷 45 分钟"
                  : "快速卷 20 分钟";
        const presetMinutes = minutes >= 90 ? 90 : minutes >= 45 ? 45 : 20;
        const examMinutes = Math.min(minutes, presetMinutes);
        tasks.push({
            kind: "exam",
            title: `模拟考 · ${preset}`,
            detail: "关掉资料计时作答；交卷后逐题看解析，把错题留进错题本。",
            minutes: examMinutes,
            section: "exam",
        });
        const left = Math.max(0, minutes - examMinutes);
        if (left >= 5) {
            tasks.push({
                kind: "wrong",
                title: "考后错题复盘",
                detail: "只回顾刚交卷的错题，标出对应知识卡。",
                minutes: Math.min(left, Math.max(5, Math.round(left * 0.5))),
                section: "wrong",
            });
        }
        if (left >= 10) {
            tasks.push({
                kind: "flashcards",
                title: "闪卡收尾",
                detail: "过到期的 5–10 张卡，结束今天。",
                minutes:
                    left - Math.min(left, Math.max(5, Math.round(left * 0.5))),
                section: "flashcards",
            });
        }
        return tasks;
    }

    const remaining = Math.max(0, minutes - warm);
    if (remaining <= 0) return tasks;

    if (phase === "acquire") {
        const [cardsMin, quizMin, visualMin] = splitMinutes(
            remaining,
            [0.5, 0.3, 0.2],
        );
        tasks.push({
            kind: "flashcards",
            title: "开场：到期闪卡",
            detail: "先回忆再翻面，唤醒昨天的记忆。",
            minutes: warm,
            section: "flashcards",
        });
        tasks.push({
            kind: "cards",
            title: `知识卡 · ${mod.icon} ${mod.name}`,
            detail: "通读要点，能用自己的话讲出每个加粗关键词；不会的标记出来。",
            minutes: cardsMin,
            section: "cards",
            moduleId: mod.id,
        });
        tasks.push({
            kind: "quiz",
            title: `专项练习 · ${mod.name}`,
            detail: "做 5–10 道对应模块题，先看解析再记结论。",
            minutes: quizMin,
            section: "quiz",
            moduleId: mod.id,
        });
        tasks.push({
            kind: "visual",
            title: "视觉演示 · 建立图像记忆",
            detail: "看一个对应的 SVG/3D 互动演示，把抽象关系和画面连起来。",
            minutes: visualMin,
            section: "visual",
            moduleId: mod.id,
        });
        return tasks;
    }

    if (phase === "consolidate") {
        const [cardsMin, quizMin, wrongMin] = splitMinutes(
            remaining,
            [0.3, 0.45, 0.25],
        );
        tasks.push({
            kind: "flashcards",
            title: "开场：到期闪卡",
            detail: "先回忆再翻面，重点看到期卡。",
            minutes: warm,
            section: "flashcards",
        });
        tasks.push({
            kind: "cards",
            title: `对比表复习 · ${mod.name}`,
            detail: "只看表格、口诀和“易错”提示，把易混点写成一句话。",
            minutes: cardsMin,
            section: "cards",
            moduleId: mod.id,
        });
        tasks.push({
            kind: "quiz",
            title: `强化刷题 · ${mod.name}`,
            detail: "专项刷题，重点练多选与情境题。",
            minutes: quizMin,
            section: "quiz",
            moduleId: mod.id,
        });
        tasks.push({
            kind: "wrong",
            title: "错题回炉",
            detail: "重做今天和前几天的错题，答对后自动移出错题本。",
            minutes: wrongMin,
            section: "wrong",
        });
        return tasks;
    }

    // recall
    const [quizMin, wrongMin, termsMin] = splitMinutes(
        remaining,
        [0.35, 0.35, 0.3],
    );
    tasks.push({
        kind: "flashcards",
        title: "开场：到期闪卡",
        detail: "遮住要点，先主动回忆再翻面。",
        minutes: warm,
        section: "flashcards",
    });
    tasks.push({
        kind: "quiz",
        title: "5 分钟快刷 / 综合题",
        detail: "合上资料提取记忆，优先做错过的模块题。",
        minutes: quizMin,
        section: "quiz",
        moduleId: mod.id,
    });
    tasks.push({
        kind: "wrong",
        title: "错题重练",
        detail: "把错题本刷到清空；每道题说出错因和正确思路。",
        minutes: wrongMin,
        section: "wrong",
    });
    tasks.push({
        kind: "terms",
        title: "名解 · 关键词提取",
        detail: "抽背名词解释，只记关键词，能连成一句通顺的话。",
        minutes: termsMin,
        section: "terms",
    });
    return tasks;
}

export function buildStudyPlan(input: {
    examDate?: string;
    today?: Date;
    minutesPerDay?: number;
    modules: Module[];
}): StudyPlan {
    const today = startOfDay(input.today ?? new Date());
    const examDay = parseExamDate(input.examDate);
    const minutes = Math.max(15, input.minutesPerDay ?? 30);
    const modules = input.modules.length
        ? input.modules
        : [{ id: "all", name: "全部", icon: "📚", c: "", desc: "" }];
    const examTime = examTimeLabel(input.examDate);
    const examDateLabel = examDay
        ? `${examDay.getMonth() + 1} 月 ${examDay.getDate()} 日`
        : "未设置";

    if (!examDay) {
        return {
            totalDays: 1,
            minutesPerDay: minutes,
            passed: false,
            examDateLabel,
            examTimeLabel: examTime,
            phases: [],
            days: [],
            finalTips: [
                "尚未设置考试日期：按一周节奏先过知识卡，再用模拟考查漏。",
                "每天 30 分钟知道–做题–复盘，比周末突击更稳。",
            ],
        };
    }

    const passed = diffDays(today, examDay) > 0;
    const totalDays = passed ? 1 : Math.max(1, diffDays(examDay, today) + 1);
    // 至少保留考试当天/复盘当天为 final，避免只剩 1 天时被标成 acquire。
    const finalDays = passed ? 1 : totalDays >= 5 ? 2 : 1;

    // 先给每一天打上 final / mock / learning 标签。
    const labels: ("final" | "mock" | "learning")[] = [];
    const learningIndexes: number[] = [];
    let mockCounter = 0;
    for (let i = 0; i < totalDays; i++) {
        if (passed || i >= totalDays - finalDays) {
            labels.push("final");
            continue;
        }
        const daysLeft = totalDays - 1 - i;
        const hasMockSlot =
            totalDays >= 5 && daysLeft >= finalDays + 1 && i >= 2;
        if (hasMockSlot && i % 4 === 2) {
            labels.push("mock");
            mockCounter += 1;
            continue;
        }
        labels.push("learning");
        learningIndexes.push(i);
    }

    // 至少安排一次模拟考（若时间够）：把最后一个学习日改成模拟考。
    if (totalDays >= 5 && mockCounter === 0 && learningIndexes.length > 0) {
        const last = learningIndexes[learningIndexes.length - 1];
        labels[last] = "mock";
        learningIndexes.pop();
        mockCounter += 1;
    }

    const learningTotal = learningIndexes.length;
    const acquireCount = learningTotal
        ? Math.max(1, Math.round(learningTotal * 0.45))
        : 0;
    const consolidateCount = learningTotal
        ? Math.max(learningTotal > 2 ? 1 : 0, Math.round(learningTotal * 0.25))
        : 0;
    const phaseByIndex = new Map<number, PlanPhaseId>();
    learningIndexes.forEach((dayIndex, order) => {
        if (order < acquireCount) phaseByIndex.set(dayIndex, "acquire");
        else if (order < acquireCount + consolidateCount)
            phaseByIndex.set(dayIndex, "consolidate");
        else phaseByIndex.set(dayIndex, "recall");
    });

    const days: PlanDay[] = [];
    let learningOrder = 0;
    for (let i = 0; i < totalDays; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        const daysLeft = passed ? -1 : totalDays - 1 - i;
        const isExamDay = !passed && daysLeft === 0;
        const isLastPrepDay = !passed && daysLeft === 1;
        const label = labels[i];
        const phase: PlanPhaseId =
            label === "final"
                ? "final"
                : label === "mock"
                  ? "mock"
                  : (phaseByIndex.get(i) ?? "recall");
        const module = modules[learningOrder % modules.length];
        const tasks = buildTasks(
            phase,
            minutes,
            module,
            isExamDay,
            isLastPrepDay,
        );
        const focus = isExamDay
            ? `轻量回顾，${examTime ? `${examTime} ` : ""}参加考试`
            : isLastPrepDay
              ? "只看冲刺手册、错题和名解，早睡"
              : phase === "mock"
                ? "整卷计时 + 错题复盘"
                : phase === "acquire"
                  ? `${module.icon} ${module.name}：先懂再记`
                  : phase === "consolidate"
                    ? `${module.icon} ${module.name}：拆开易混点`
                    : phase === "final"
                      ? "冲刺手册 + 错题 + 名解，轻量回顾"
                      : "主动回忆：刷题 + 错题 + 名解";
        days.push({
            key: dateKey(date),
            dateLabel: `${date.getMonth() + 1}月${date.getDate()}日`,
            weekday: `周${"日一二三四五六"[date.getDay()]}`,
            daysLeft,
            phase,
            phaseName: PHASE_NAME[phase],
            focus,
            isToday: i === 0,
            isExamDay,
            tasks,
        });
        if (label === "learning") learningOrder += 1;
    }

    const phaseOrder: PlanPhaseId[] = [
        "acquire",
        "consolidate",
        "recall",
        "mock",
        "final",
    ];
    const phases = phaseOrder
        .map((id) => ({
            id,
            name: PHASE_NAME[id],
            days: days.filter((day) => day.phase === id).length,
            desc: PHASE_DESC[id],
        }))
        .filter((phase) => phase.days > 0);

    const finalTips = [
        `考试时间：${examDateLabel}${examTime ? ` ${examTime}` : ""}。提前确认地点/线上入口与证件。`,
        "考前一晚只看冲刺手册、错题关键词和名解，不做新题、不熬夜。",
        "考试当天提前 15–20 分钟就位，先浏览题型，再按“先易后难”作答。",
        "单选先排除明显错的；多选不确定时宁可少选，回看“必须全对才得分”。",
        "名解/简答先写关键词，再组成完整句子；情境题按“四诊信息→证型→护则→措施→观察评价”作答。",
        "所有题目都是模拟练习；遇到真实临床问题以所在医院制度为准。",
    ];

    return {
        totalDays,
        minutesPerDay: minutes,
        passed,
        examDateLabel,
        examTimeLabel: examTime,
        phases,
        days,
        finalTips,
    };
}
