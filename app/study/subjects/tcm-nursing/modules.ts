import type { Module } from "../../types";

/**
 * 中医护理科目的模块清单。
 *
 * 模块 id 统一带 `tcm-` 前缀，避免与护理质控科目的 m1..m7 冲突（实战小游戏
 * 与错题推荐按模块 id 关联）。题库 / 知识卡只引用这里的 id。
 */
export const TCM_MODULE = {
    yinyang: "tcm-m1",
    zangxiang: "tcm-m2",
    diagnostics: "tcm-m3",
    nursing: "tcm-m4",
    techniques: "tcm-m5",
    acupoints: "tcm-m6",
    materia: "tcm-m7",
    comprehensive: "tcm-m8",
} as const;

export type TcmModuleId = (typeof TCM_MODULE)[keyof typeof TCM_MODULE];

export const TCM_MODULES: Module[] = [
    {
        id: TCM_MODULE.yinyang,
        name: "阴阳五行",
        icon: "☯️",
        c: "#ef4444",
        desc: "阴阳学说 · 五行生克 · 治法总纲",
    },
    {
        id: TCM_MODULE.zangxiang,
        name: "藏象气血经络",
        icon: "🫀",
        c: "#f59e0b",
        desc: "五脏六腑 · 气血津液 · 十二经脉",
    },
    {
        id: TCM_MODULE.diagnostics,
        name: "病因·四诊·辨证",
        icon: "🔍",
        c: "#8b5cf6",
        desc: "病因病机 · 望闻问切 · 八纲辨证",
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
        desc: "艾灸 · 拔罐 · 刮痧 · 耳穴 · 熏洗",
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
