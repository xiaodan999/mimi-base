import type { Card, QuizItem, StudySubject } from "../../types";
import {
    bank as acupointsBank,
    cards as acupointsCards,
} from "./content/acupoints";
import {
    bank as comprehensiveBank,
    cards as comprehensiveCards,
} from "./content/comprehensive";
import {
    bank as diagnosticsBank,
    cards as diagnosticsCards,
} from "./content/diagnostics";
import { bank as materiaBank, cards as materiaCards } from "./content/materia";
import { bank as nursingBank, cards as nursingCards } from "./content/nursing";
import {
    bank as techniquesBank,
    cards as techniquesCards,
} from "./content/techniques";
import { bank as yinyangBank, cards as yinyangCards } from "./content/yinyang";
import {
    bank as zangxiangBank,
    cards as zangxiangCards,
} from "./content/zangxiang";
import { TCM_MODULE, TCM_MODULES } from "./modules";
import { TCM_DISCLAIMER, TCM_REFERENCES, TCM_SCOPE_NOTE } from "./sources";

export const TCM_CARDS: Card[] = [
    ...yinyangCards,
    ...zangxiangCards,
    ...diagnosticsCards,
    ...nursingCards,
    ...techniquesCards,
    ...acupointsCards,
    ...materiaCards,
    ...comprehensiveCards,
];

export const TCM_BANK: QuizItem[] = [
    ...yinyangBank,
    ...zangxiangBank,
    ...diagnosticsBank,
    ...nursingBank,
    ...techniquesBank,
    ...acupointsBank,
    ...materiaBank,
    ...comprehensiveBank,
];

export const TCM_MODULE_IDS = Object.values(TCM_MODULE);

export const tcmNursing: StudySubject = {
    id: "tcm-nursing",
    title: "中医护理",
    subtitle: "第一季护理理论考试（中医知识）· 模拟练习",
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
