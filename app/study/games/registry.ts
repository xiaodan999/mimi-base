import type { Progress } from "../types";

/** 实战小游戏的元数据；hub 的楼层图和列表都从这里读 */
export type GameStatus = "ready" | "soon" | "boss";

export type GameMeta = {
    id: string;
    title: string;
    subtitle: string;
    icon: string;
    /** 医院楼层图上的房间名 */
    room: string;
    accent: string;
    minutes: number;
    status: GameStatus;
    desc: string;
    /** 房间在等距地图上的格子坐标 */
    grid: [number, number];
    /** 这局实战覆盖的模块，用于「薄弱模块 → 去实战」推荐 */
    modules: string[];
    /** 这局实战用到的知识卡，用于游戏 ↔ 卡片双向链接 */
    cards: string[];
    /** 归属科目；缺省为护理质控（历史数据）。 */
    subjectId?: string;
    /** boss 解锁条件；没有就默认开放 */
    unlock?: { gameId: string; stars: number }[];
};

const DEFAULT_SUBJECT_ID = "nursing-qc";

export function gameSubjectId(game: GameMeta): string {
    return game.subjectId ?? DEFAULT_SUBJECT_ID;
}

export function gamesForSubject(subjectId: string): GameMeta[] {
    return GAMES.filter((game) => gameSubjectId(game) === subjectId);
}

export const GAMES: GameMeta[] = [
    {
        id: "ward-hazard",
        title: "夜巡",
        subtitle: "3D 病房找隐患",
        icon: "🔎",
        room: "病房",
        accent: "#38bdf8",
        minutes: 3,
        status: "ready",
        desc: "转一圈病房，找出 8 处会伤害患者的安全隐患，并亲手改掉它。",
        grid: [0, 0],
        modules: ["m1", "m2", "m3", "m4", "m5", "m6"],
        cards: [
            "c01",
            "c03",
            "c04",
            "c07",
            "c08",
            "c09",
            "c16",
            "c19",
            "c20",
            "c21",
            "c22",
            "c25",
            "c26",
            "c29",
            "c32",
            "c34",
        ],
    },
    {
        id: "blood-room",
        title: "输血密室",
        subtitle: "七道关卡的用血安全",
        icon: "🩸",
        room: "输血室",
        accent: "#fb7185",
        minutes: 5,
        status: "ready",
        desc: "从采血到血袋回收，七道门锁住一条命。错一步就是一次 near miss。",
        grid: [1, 0],
        modules: ["m3"],
        cards: ["c25", "c26", "c27"],
    },
    {
        id: "defib",
        title: "除颤时刻",
        subtitle: "导联定位 + CPR 节奏",
        icon: "⚡",
        room: "抢救室",
        accent: "#fbbf24",
        minutes: 4,
        status: "ready",
        desc: "在可旋转的 3D 身体上贴五色导联和除颤电极，再按 110 次/分按压。",
        grid: [2, 0],
        modules: ["m6"],
        cards: ["c38", "c39"],
    },
    {
        id: "skin",
        title: "皮肤之下",
        subtitle: "3D 压疮分层与分期",
        icon: "🔬",
        room: "皮肤科",
        accent: "#a78bfa",
        minutes: 5,
        status: "ready",
        desc: "切开一块 3D 皮肤，看到皮下脂肪、肌肉和骨面，再判断压疮分期。",
        grid: [0, 1],
        modules: ["m2"],
        cards: ["c11", "c13"],
    },
    {
        id: "shift",
        title: "20:00 夜班",
        subtitle: "综合病例 boss 战",
        icon: "🌙",
        room: "护士站",
        accent: "#34d399",
        minutes: 8,
        status: "boss",
        desc: "输血反应、危急值、跌倒、火灾同时发生。你只有一双手，先救谁？",
        grid: [1, 1],
        modules: ["m1", "m2", "m3", "m5", "m6"],
        cards: ["c03", "c04", "c08", "c25", "c26", "c31"],
        unlock: [
            { gameId: "ward-hazard", stars: 2 },
            { gameId: "blood-room", stars: 2 },
        ],
    },
    {
        id: "tcm-anatomy",
        title: "3D 经络穴位",
        subtitle: "可旋转人体与十四经脉",
        icon: "🧭",
        room: "经络馆",
        accent: "#38bdf8",
        minutes: 5,
        status: "ready",
        desc: "转动人体模型，查看十四经脉走向与 32 个常用穴位的定位、主治和注意事项。",
        grid: [0, 0],
        modules: ["tcm-m13", "tcm-m6"],
        cards: ["tcm-c71", "tcm-c72", "tcm-c73", "tcm-c84"],
        subjectId: "tcm-nursing",
    },
    {
        id: "tcm-zangfu",
        title: "3D 藏象脏腑",
        subtitle: "脏腑位置与功能对照",
        icon: "🫀",
        room: "藏象馆",
        accent: "#f472b6",
        minutes: 4,
        status: "ready",
        desc: "在 3D 人体里点击心肝脾肺肾等脏腑，对照中医功能与现代解剖。",
        grid: [1, 0],
        modules: ["tcm-m4"],
        cards: [
            "tcm-bc12",
            "tcm-bc13",
            "tcm-bc14",
            "tcm-bc15",
            "tcm-bc16",
            "tcm-bc17",
        ],
        subjectId: "tcm-nursing",
    },
    {
        id: "tcm-five",
        title: "五行生克",
        subtitle: "拖拽排列生克循环",
        icon: "☯️",
        room: "五行阁",
        accent: "#f59e0b",
        minutes: 4,
        status: "ready",
        desc: "把木火土金水拖进相生/相克循环，再完成关系速答。",
        grid: [2, 0],
        modules: ["tcm-m3"],
        cards: ["tcm-bc07", "tcm-bc08", "tcm-bc09", "tcm-bc10", "tcm-bc11"],
        subjectId: "tcm-nursing",
    },
    {
        id: "tcm-syndrome",
        title: "辨证模拟",
        subtitle: "读病例·辨证型·选护则",
        icon: "🧩",
        room: "辨证室",
        accent: "#34d399",
        minutes: 6,
        status: "ready",
        desc: "8 个常见证型模拟病例，选出证型和护理原则，再看简单解析。",
        grid: [0, 1],
        modules: ["tcm-m9"],
        cards: ["tcm-bc42", "tcm-bc43", "tcm-bc44", "tcm-bc45"],
        subjectId: "tcm-nursing",
    },
    {
        id: "tcm-techniques",
        title: "护理技术馆",
        subtitle: "七项技术·安全核对",
        icon: "🔥",
        room: "技术馆",
        accent: "#fb7185",
        minutes: 6,
        status: "ready",
        desc: "艾灸、拔罐、刮痧、耳穴、按摩、熏洗等适应/禁忌与安全核对。",
        grid: [1, 1],
        modules: ["tcm-m12"],
        cards: [
            "tcm-c55",
            "tcm-c57",
            "tcm-c59",
            "tcm-c60",
            "tcm-c61",
            "tcm-c63",
            "tcm-c67",
            "tcm-c68",
            "tcm-c69",
        ],
        subjectId: "tcm-nursing",
    },
];

export function getGame(
    id: string | undefined,
    subjectId?: string,
): GameMeta | undefined {
    const game = GAMES.find((item) => item.id === id);
    if (!game) return undefined;
    if (subjectId && gameSubjectId(game) !== subjectId) return undefined;
    return game;
}

/** 卡片详情里的「去实战」：优先开放中的专属游戏，最后才推荐 boss */
export function gameForCard(
    cardId: string,
    subjectId?: string,
): GameMeta | undefined {
    const matches = GAMES.filter(
        (game) =>
            game.cards.includes(cardId) &&
            (!subjectId || gameSubjectId(game) === subjectId),
    );
    return (
        matches
            .filter((game) => game.status === "ready")
            .sort((a, b) => a.cards.length - b.cards.length)[0] ??
        matches
            .filter((game) => game.status === "boss")
            .sort((a, b) => a.cards.length - b.cards.length)[0]
    );
}

/** 薄弱模块推荐：优先开放的专属游戏，其次综合游戏 */
export function gameForModule(
    moduleId: string,
    subjectId?: string,
): GameMeta | undefined {
    const matches = GAMES.filter(
        (game) =>
            game.modules.includes(moduleId) &&
            (!subjectId || gameSubjectId(game) === subjectId),
    );
    return (
        matches
            .filter((game) => game.status === "ready")
            .sort(
                (a, b) =>
                    a.modules.length - b.modules.length ||
                    a.cards.length - b.cards.length,
            )[0] ??
        matches
            .filter((game) => game.status === "boss")
            .sort(
                (a, b) =>
                    a.modules.length - b.modules.length ||
                    a.cards.length - b.cards.length,
            )[0]
    );
}

export function isGameUnlocked(game: GameMeta, progress: Progress): boolean {
    if (game.status === "soon") return false;
    if (!game.unlock?.length) return true;
    return game.unlock.every(
        (requirement) =>
            (progress.games?.[requirement.gameId]?.stars ?? 0) >=
            requirement.stars,
    );
}

export function unlockText(game: GameMeta): string {
    if (!game.unlock?.length) return "";
    return game.unlock
        .map((item) => {
            const required = getGame(item.gameId);
            return `${required?.title ?? item.gameId} ${item.stars} 星`;
        })
        .join(" + ");
}
