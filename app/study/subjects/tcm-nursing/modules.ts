import type { Module } from "../../types";

/**
 * 中医护理科目的模块清单。
 *
 * 前 10 个是按考试提纲整理的基础理论，后 5 个是实用的护理操作、穴位、
 * 中药饮食与综合情景。模块 id 统一带 `tcm-` 前缀，避免与护理质控科目的
 * m1..m7 冲突（实战小游戏与错题推荐按模块 id 关联）。
 */
export const TCM_MODULE = {
    features: "tcm-m1",
    yinyang: "tcm-m2",
    fiveElements: "tcm-m3",
    zangxiang: "tcm-m4",
    qiBlood: "tcm-m5",
    meridians: "tcm-m6",
    etiology: "tcm-m7",
    diagnostics: "tcm-m8",
    syndrome: "tcm-m9",
    treatment: "tcm-m10",
    nursing: "tcm-m11",
    techniques: "tcm-m12",
    acupoints: "tcm-m13",
    materia: "tcm-m14",
    comprehensive: "tcm-m15",
} as const;

export type TcmModuleId = (typeof TCM_MODULE)[keyof typeof TCM_MODULE];

export const TCM_MODULES: Module[] = [
    {
        id: TCM_MODULE.features,
        name: "中医理论特点",
        icon: "🧭",
        c: "#0d9488",
        desc: "整体观念 · 辨证论治",
    },
    {
        id: TCM_MODULE.yinyang,
        name: "阴阳学说",
        icon: "☯️",
        c: "#ef4444",
        desc: "概念属性 · 对立互根消长转化 · 应用",
    },
    {
        id: TCM_MODULE.fiveElements,
        name: "五行学说",
        icon: "🌳",
        c: "#f59e0b",
        desc: "五行特性 · 生克乘侮 · 五脏配属",
    },
    {
        id: TCM_MODULE.zangxiang,
        name: "藏象学说",
        icon: "🫀",
        c: "#ec4899",
        desc: "五脏功能 · 六腑 · 奇恒之腑 · 脏腑关系",
    },
    {
        id: TCM_MODULE.qiBlood,
        name: "气血津液",
        icon: "🩸",
        c: "#8b5cf6",
        desc: "气 · 血 · 津液 · 气血关系",
    },
    {
        id: TCM_MODULE.meridians,
        name: "经络学说",
        icon: "🧭",
        c: "#0ea5e9",
        desc: "经络组成 · 十二经脉 · 奇经八脉",
    },
    {
        id: TCM_MODULE.etiology,
        name: "病因病机",
        icon: "🌦️",
        c: "#14b8a6",
        desc: "六淫 · 七情 · 痰饮瘀血 · 基本病机",
    },
    {
        id: TCM_MODULE.diagnostics,
        name: "四诊",
        icon: "🔍",
        c: "#6366f1",
        desc: "望闻问切 · 舌诊 · 常见脉象",
    },
    {
        id: TCM_MODULE.syndrome,
        name: "辨证",
        icon: "⚖️",
        c: "#f97316",
        desc: "八纲辨证 · 常见脏腑证型 · 了解六经卫气营血",
    },
    {
        id: TCM_MODULE.treatment,
        name: "治则治法",
        icon: "🛠️",
        c: "#16a34a",
        desc: "基本治则 · 汗吐下和温清补消八法",
    },
    {
        id: TCM_MODULE.nursing,
        name: "中医护理基础",
        icon: "🌿",
        c: "#10b981",
        desc: "整体观念 · 辨证施护 · 情志饮食起居",
    },
    {
        id: TCM_MODULE.techniques,
        name: "中医护理技术",
        icon: "🔥",
        c: "#f97316",
        desc: "艾灸 · 拔罐 · 刮痧 · 耳穴 · 按摩 · 熏洗",
    },
    {
        id: TCM_MODULE.acupoints,
        name: "常见穴位速记",
        icon: "📍",
        c: "#0ea5e9",
        desc: "定位 · 归经 · 主治 · 注意事项",
    },
    {
        id: TCM_MODULE.materia,
        name: "中药与饮食",
        icon: "🍵",
        c: "#14b8a6",
        desc: "中药分类 · 服药安全 · 食疗宜忌",
    },
    {
        id: TCM_MODULE.comprehensive,
        name: "综合辨证情景",
        icon: "🧩",
        c: "#ec4899",
        desc: "病例情景 · 辨证施护 · 综合模拟",
    },
];
