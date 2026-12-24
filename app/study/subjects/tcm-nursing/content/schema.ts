import type { Card, QuizItem } from "../../../types";

/**
 * 每个内容分册导出的结构。所有 quiz item 必须带 `m`（见 ../modules.ts）
 * 和 `exp`（解析）；带 `card` 时必须是本科目里真实存在的卡 id。
 */
export type TcmContentPart = {
    cards: Card[];
    bank: QuizItem[];
};

/**
 * 富文本只允许 <b> / <strong> / <br>，知识卡渲染器不解析其它标签。
 * 题目解析（exp）同样按纯文本显示，不写 HTML。
 */
export const TCM_DISCLAIMER =
    "本平台内容为教学模拟与复习整理，不是官方考试大纲或真题；临床操作以所在医院制度、执业范围及带教老师指导为准。";
