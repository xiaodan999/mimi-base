import type { Card, QuizItem, StudySubject } from "../../types";
import {
    bank as etiologyBank,
    cards as etiologyCards,
} from "./content/etiology-diagnostics";
import {
    bank as foundationsBank,
    cards as foundationsCards,
} from "./content/foundations";
import {
    bank as qiMeridianBank,
    cards as qiMeridianCards,
} from "./content/qi-meridian";
import {
    bank as syndromeBank,
    cards as syndromeCards,
} from "./content/syndrome-treatment";
import {
    bank as zangxiangBank,
    cards as zangxiangCards,
} from "./content/zangxiang-simple";
import { TCM_MODULES } from "./modules";
import { TCM_DISCLAIMER, TCM_REFERENCES, TCM_SCOPE_NOTE } from "./sources";

export const TCM_CARDS: Card[] = [
    ...foundationsCards,
    ...zangxiangCards,
    ...qiMeridianCards,
    ...etiologyCards,
    ...syndromeCards,
];

export const TCM_BANK: QuizItem[] = [
    ...foundationsBank,
    ...zangxiangBank,
    ...qiMeridianBank,
    ...etiologyBank,
    ...syndromeBank,
];

export const TCM_MODULE_IDS = Object.values(TCM_MODULES);

export const tcmNursing: StudySubject = {
    id: "tcm-nursing",
    title: "中医护理",
    subtitle: "第一季护理理论考试（中医知识）· 基础提纲版",
    kind: "quiz",
    icon: "🌿",
    accent: "#0d9488",
    examDate: "2027-01-12T16:00:00+08:00",
    features: ["visual", "flashcards", "plan"],
    modules: TCM_MODULES,
    cards: TCM_CARDS,
    bank: TCM_BANK,
    disclaimer: TCM_DISCLAIMER,
    scopeNote: TCM_SCOPE_NOTE,
    references: TCM_REFERENCES,
};

export default tcmNursing;
