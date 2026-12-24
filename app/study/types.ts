/**
 * 学习基地的通用数据模型。
 *
 * 一个「科目」(StudySubject) 目前支持三种形态：
 * - quiz  题库 + 知识卡（护理质控就是这种）
 * - doc   纯文档阅读（预留）
 * - media 视频 / 音频（预留）
 *
 * 新增科目 = 在 app/study/subjects/ 下加一个目录并导出 StudySubject，
 * 再到 app/study/registry.ts 注册，不需要改路由和组件。
 */

export type Module = {
    id: string;
    name: string;
    icon: string;
    /** CSS 颜色，例如 "var(--m1)" */
    c: string;
    desc: string;
};

export type CardTable = {
    head: string[];
    rows: string[][];
    /** 每列宽度，例如 ["78%", "22%"]，缺省时等分 */
    w?: string[];
    note?: string;
};

export type CardSection = {
    h: string;
    items: string[];
};

export type Card = {
    id: string;
    /** 所属模块 id */
    m: string;
    t: string;
    /** 核心 / 高频 / 易错 / 必背 / 衍生 */
    tag: string;
    /** 动画演示 id，见 components/widgets/registry.tsx */
    demo?: string | null;
    demoArg?: string | string[];
    points?: string[];
    table?: CardTable;
    sections?: CardSection[];
    memo?: string;
    trap?: string;
};

type BaseItem = {
    id: string;
    /** 所属模块 id */
    m: string;
    /** 所属知识卡 id；用于「做这张卡的题」按卡片抽题 */
    card?: string;
    stem: string;
    exp?: string;
};

export type SingleItem = BaseItem & {
    type: "single";
    o: string[];
    a: number;
};

export type MultiItem = BaseItem & {
    type: "multi";
    o: string[];
    a: number[];
};

export type BlankItem = BaseItem & {
    type: "blank";
    /** 每个空一个答案，`|` 分隔可接受的其他写法 */
    ans: string[];
};

export type TermItem = BaseItem & {
    type: "term";
    ans: string;
    keys: string[];
};

export type ShortItem = BaseItem & {
    type: "short";
    ans: string;
    keys: string[];
};

export type QuizItem =
    SingleItem | MultiItem | BlankItem | TermItem | ShortItem;

export type QuizType = QuizItem["type"];

/** 用户作答：单选是下标，多选是下标数组，其余是文本 */
export type Answer = number | number[] | string | undefined;

export type SubjectKind = "quiz" | "doc" | "media";

/** 某个科目额外启用的学习中心板块（默认只显示基础 tab）。 */
export type StudyFeature = "visual" | "flashcards" | "plan";

export type StudyReference = {
    title: string;
    detail: string;
};

export type StudySubject = {
    id: string;
    title: string;
    subtitle: string;
    kind: SubjectKind;
    icon: string;
    /** 主题色（十六进制），用于科目卡片 */
    accent: string;
    /** 考试日期（ISO 字符串），有则显示倒计时 */
    examDate?: string;
    modules: Module[];
    cards: Card[];
    bank: QuizItem[];
    /** 额外的板块：视觉学习中心 / 闪卡 / 学习计划 */
    features?: StudyFeature[];
    /** 页面底部/首页显示的课程声明（如模拟题声明） */
    disclaimer?: string;
    /** 考试范围/资料说明（非官方大纲时说明来源与假设） */
    scopeNote?: string;
    /** 参考书目与资料说明（首页资料卡展示） */
    references?: StudyReference[];
};

/** 知识卡里互动演示的状态（存 study_progress.data.widgets） */
export type CardWidgetState = {
    /** 单值：滑杆刻度 / 计时分钟 / 总分等 */
    value?: number;
    /** 流程走到第几步（从 0 开始） */
    step?: number;
    /** 当前选中的选项 id */
    option?: string;
    /** 多选清单里已勾选的 id */
    checks?: string[];
    /** 多项评分：维度 id -> 分值 */
    vals?: Record<string, number>;
    /** 用户至少完整玩过一次 */
    done?: 1;
    updated?: number;
};

/**
 * 一道题的间隔重复（SM-2）排程状态，存在 progress.srs[题目 id]。
 * due / interval 用「天」为单位的时间戳（毫秒）与天数；ease 是难度系数。
 */
export type SrsItem = {
    /** 下一次到期复习的时间戳（ms） */
    due: number;
    /** 当前间隔（天） */
    interval: number;
    /** SM-2 难度系数，>= 1.3 */
    ease: number;
    /** 连续答对次数 */
    reps: number;
    /** 累计遗忘（答错）次数 */
    lapses: number;
};

/** 一个实战小游戏的个人最佳 */
export type GameProgress = {
    /** 玩过几局 */
    plays: number;
    /** 最高分（百分制） */
    best: number;
    /** 最高星数 */
    stars: 0 | 1 | 2 | 3;
    /** 最近一次游玩时间 */
    last: number;
    /** 最高连击（夜巡用） */
    bestCombo?: number;
};

/** 当天的学习计数，用于每日任务；跨天自动归零 */
export type DailyStats = {
    date: string;
    questions: number;
    correct: number;
    cards: number;
    games: number;
};

/** 每日任务的领取状态；任务本身由 DailyStats 推导 */
export type QuestState = {
    date: string;
    awarded?: 1;
};

/** 一条学习进度（存 PocketBase 的 study_progress.data） */
export type Progress = {
    cards: Record<string, { seen?: 1; k?: 0 | 1 }>;
    stat: Record<string, { r: number; w: number }>;
    wrong: Record<string, { c: number; t: number }>;
    /**
     * 错题本的删除墓碑：答对时会删掉 wrong 里的条目，合并写入时没有墓碑就
     * 分不清「这台设备删过」和「另一台设备才加过」，只能整表覆盖。
     * id → 删除时间戳（ms）。
     */
    wrongDeleted: Record<string, number>;
    exams: { name: string; score: number; date: string; ts: number }[];
    terms: Record<string, { k?: number; flip?: number }>;
    days: string[];
    lastDay: string;
    widgets: Record<string, CardWidgetState>;
    /** 实战小游戏的最佳成绩 */
    games: Record<string, GameProgress>;
    /** 累计经验值 */
    xp: number;
    /** 已解锁徽章 id */
    badges: string[];
    /** 今日计数 */
    daily: DailyStats;
    /** 今日任务的领取状态 */
    quest: QuestState;
    /** 间隔重复排程（SM-2），按题目 id 存 */
    srs: Record<string, SrsItem>;
};

export function emptyProgress(): Progress {
    return {
        cards: {},
        stat: {},
        wrong: {},
        wrongDeleted: {},
        exams: [],
        terms: {},
        days: [],
        lastDay: "",
        widgets: {},
        games: {},
        xp: 0,
        badges: [],
        daily: { date: "", questions: 0, correct: 0, cards: 0, games: 0 },
        quest: { date: "" },
        srs: {},
    };
}
