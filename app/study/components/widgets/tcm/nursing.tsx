import { type KeyboardEvent } from "react";

import type { Card } from "../../../types";
import { Checklist, ChipRow, Note, ScoreBox, WidgetShell } from "../kit";
import { useWidgetState } from "../useWidget";
import "./nursing.css";

/* -------------------------------------------------------------------------- */
/* 共用小组件与答题辅助                                                         */
/* -------------------------------------------------------------------------- */

function keyActivate(run: () => void) {
    return (event: KeyboardEvent<SVGGElement>) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            run();
        }
    };
}

function readAnswer(checks: string[], index: number): string | null {
    const prefix = `${index}:`;
    const hit = checks.find((entry) => entry.startsWith(prefix));
    return hit ? hit.slice(prefix.length) : null;
}

function writeAnswer(checks: string[], index: number, value: string): string[] {
    const prefix = `${index}:`;
    return [
        ...checks.filter((entry) => !entry.startsWith(prefix)),
        `${prefix}${value}`,
    ];
}

/** 可点击的示意图节点：支持键盘激活与选中脉冲 */
function DiagramNode({
    x,
    y,
    label,
    on = false,
    wrong = false,
    r = 14,
    wide = false,
    ariaLabel,
    onPick,
}: {
    x: number;
    y: number;
    label: string;
    on?: boolean;
    wrong?: boolean;
    r?: number;
    wide?: boolean;
    ariaLabel?: string;
    onPick: () => void;
}) {
    return (
        <g
            className={`tcm-nur-node ${on ? "on" : ""} ${wrong ? "wrong" : ""} ${
                wide ? "wide" : ""
            }`}
            role="button"
            tabIndex={0}
            aria-label={ariaLabel ?? label}
            aria-pressed={on}
            onClick={onPick}
            onKeyDown={keyActivate(onPick)}
        >
            <circle cx={x} cy={y} r={r + 4} fill="transparent" />
            {on && (
                <circle cx={x} cy={y} r={r + 6} className="tcm-nur-node-ring" />
            )}
            <circle cx={x} cy={y} r={r} className="tcm-nur-node-dot" />
            <text x={x} y={y} className="tcm-nur-node-label">
                {label}
            </text>
        </g>
    );
}

function ModeTabs({
    tabs,
    value,
    onPick,
    label,
}: {
    tabs: string[];
    value: number;
    onPick: (index: number) => void;
    label: string;
}) {
    return (
        <div className="tcm-nur-tabs" role="tablist" aria-label={label}>
            {tabs.map((tab, index) => (
                <button
                    type="button"
                    role="tab"
                    aria-selected={value === index}
                    key={tab}
                    className={`tcm-nur-tab ${value === index ? "on" : ""}`}
                    onClick={() => onPick(index)}
                >
                    {tab}
                </button>
            ))}
        </div>
    );
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
    return (
        <div className="tcm-nur-sec-head">
            <b>{title}</b>
            {sub && <span>{sub}</span>}
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/* 1. 藏象五脏六腑                                                              */
/* -------------------------------------------------------------------------- */

type ZangItem = {
    id: string;
    name: string;
    epithet: string;
    x: number;
    y: number;
    functions: string[];
    facts: { k: string; v: string }[];
    note: string;
};

const ZANG_ITEMS: ZangItem[] = [
    {
        id: "xin",
        name: "心",
        epithet: "君主之官",
        x: 158,
        y: 78,
        functions: [
            "主血脉：推动血液在脉中运行。",
            "主神明（藏神）：统帅脏腑形体官窍及精神意识思维活动。",
        ],
        facts: [
            { k: "在体", v: "合脉" },
            { k: "在窍", v: "舌" },
            { k: "在志", v: "喜" },
            { k: "在液", v: "汗" },
            { k: "其华", v: "面" },
            { k: "相表里", v: "小肠" },
        ],
        note: "中医的“心主神明”不等同于现代解剖学的心脏功能。",
    },
    {
        id: "fei",
        name: "肺",
        epithet: "华盖、娇脏、水之上源",
        x: 182,
        y: 70,
        functions: ["主气、司呼吸。", "主宣发肃降，通调水道，朝百脉、主治节。"],
        facts: [
            { k: "在体", v: "合皮" },
            { k: "在窍", v: "鼻" },
            { k: "在志", v: "悲（忧）" },
            { k: "在液", v: "涕" },
            { k: "其华", v: "毛" },
            { k: "相表里", v: "大肠" },
        ],
        note: "肺主气、通调水道是功能概括，不等同于单纯解剖呼吸器官。",
    },
    {
        id: "pi",
        name: "脾",
        epithet: "后天之本、气血生化之源",
        x: 181,
        y: 112,
        functions: ["主运化：运化水谷与水液。", "主升清；主统血。"],
        facts: [
            { k: "在体", v: "合肌肉、主四肢" },
            { k: "在窍", v: "口" },
            { k: "在志", v: "思" },
            { k: "在液", v: "涎" },
            { k: "其华", v: "唇" },
            { k: "相表里", v: "胃" },
        ],
        note: "中医“脾”涵盖运化、统血等功能，不等同于解剖学脾脏或胰腺。",
    },
    {
        id: "gan",
        name: "肝",
        epithet: "刚脏，体阴而用阳",
        x: 138,
        y: 106,
        functions: [
            "主疏泄：调畅气机与情志，促进脾胃运化与胆汁排泄。",
            "主藏血：贮藏血液、调节血量、防止出血。",
        ],
        facts: [
            { k: "在体", v: "合筋" },
            { k: "在窍", v: "目" },
            { k: "在志", v: "怒" },
            { k: "在液", v: "泪" },
            { k: "其华", v: "爪" },
            { k: "相表里", v: "胆" },
        ],
        note: "“肝主疏泄、藏血”是功能概念，不等同于现代解剖肝脏。",
    },
    {
        id: "shen",
        name: "肾",
        epithet: "先天之本、封藏之本",
        x: 160,
        y: 144,
        functions: ["藏精，主生长发育与生殖。", "主水；主纳气。"],
        facts: [
            { k: "在体", v: "合骨" },
            { k: "在窍", v: "耳及二阴" },
            { k: "在志", v: "恐" },
            { k: "在液", v: "唾" },
            { k: "其华", v: "发" },
            { k: "相表里", v: "膀胱" },
        ],
        note: "中医“肾”涵盖生殖、生长发育、水液等多系统功能，不等同于解剖肾脏。",
    },
];

const FU_ITEMS: ZangItem[] = [
    {
        id: "dan",
        name: "胆",
        epithet: "中精之府；又属奇恒之腑",
        x: 140,
        y: 96,
        functions: ["贮藏和排泄胆汁。", "主决断。"],
        facts: [
            { k: "别称", v: "中精之府" },
            { k: "相表里", v: "肝" },
            { k: "生理特点", v: "传化物而不藏（又属奇恒之腑）" },
        ],
        note: "胆既属六腑又属奇恒之腑；“胆主决断”是功能概念。",
    },
    {
        id: "wei",
        name: "胃",
        epithet: "水谷之海、太仓",
        x: 160,
        y: 108,
        functions: ["受纳、腐熟水谷。", "主通降，喜润恶燥。"],
        facts: [
            { k: "别称", v: "水谷之海、太仓" },
            { k: "相表里", v: "脾" },
            { k: "生理特点", v: "传化物而不藏，以降为顺" },
        ],
        note: "胃主受纳通降，不等同于解剖学胃的全部消化功能。",
    },
    {
        id: "xiaochang",
        name: "小肠",
        epithet: "受盛之官",
        x: 160,
        y: 124,
        functions: ["受盛化物。", "泌别清浊（主液）。"],
        facts: [
            { k: "别称", v: "受盛之官" },
            { k: "相表里", v: "心" },
            { k: "生理特点", v: "传化物而不藏" },
        ],
        note: "“泌别清浊”是功能概括，不等同于现代解剖小肠的全部吸收功能。",
    },
    {
        id: "dachang",
        name: "大肠",
        epithet: "传导之官",
        x: 180,
        y: 134,
        functions: ["传化糟粕。", "主津（吸收部分水液）。"],
        facts: [
            { k: "别称", v: "传导之官" },
            { k: "相表里", v: "肺" },
            { k: "生理特点", v: "传化物而不藏，以通为用" },
        ],
        note: "“大肠主津”是功能概括，不等同于解剖结肠的全部功能。",
    },
    {
        id: "pangguang",
        name: "膀胱",
        epithet: "州都之官",
        x: 160,
        y: 156,
        functions: ["贮尿、排尿。", "赖肾气化而开合有度。"],
        facts: [
            { k: "别称", v: "州都之官" },
            { k: "相表里", v: "肾" },
            { k: "生理特点", v: "传化物而不藏" },
        ],
        note: "膀胱贮尿排尿赖肾的气化；排尿异常需结合现代医学评估。",
    },
    {
        id: "sanjiao",
        name: "三焦",
        epithet: "决渎之官、孤府",
        x: 220,
        y: 110,
        functions: ["通行元气。", "运行水液；分上、中、下三焦。"],
        facts: [
            { k: "别称", v: "决渎之官、孤府" },
            { k: "相表里", v: "心包" },
            { k: "生理特点", v: "功能概念，无单一解剖对应" },
        ],
        note: "三焦是藏象的功能概念，不等同于某一个解剖器官。",
    },
];

type PairItem = {
    id: string;
    zangId: string;
    fuId: string;
    zang: string;
    fu: string;
    channel: string;
    desc: string;
    tip: string;
};

const PAIRS: PairItem[] = [
    {
        id: "pair-xin",
        zangId: "xin",
        fuId: "xiaochang",
        zang: "心",
        fu: "小肠",
        channel: "手少阴—手太阳",
        desc: "心主血脉，小肠泌别清浊，吸收精微上输心肺以化血；心火可下移小肠。",
        tip: "心与小肠通过经络相互络属，生理上相互配合；“心火下移小肠”是常考联系。",
    },
    {
        id: "pair-fei",
        zangId: "fei",
        fuId: "dachang",
        zang: "肺",
        fu: "大肠",
        channel: "手太阴—手阳明",
        desc: "肺气肃降助大肠传导，大肠通降助肺气宣降。",
        tip: "肺与大肠表里配合；大便不畅原因多样，护理需结合饮食、活动与病情综合评估。",
    },
    {
        id: "pair-pi",
        zangId: "pi",
        fuId: "wei",
        zang: "脾",
        fu: "胃",
        channel: "足太阴—足阳明",
        desc: "脾与胃纳运相得、升降相因、燥湿相济，共同完成水谷受纳腐熟与运化。",
        tip: "脾升胃降、燥湿相济，是“脾胃为后天之本”的配合基础。",
    },
    {
        id: "pair-gan",
        zangId: "gan",
        fuId: "dan",
        zang: "肝",
        fu: "胆",
        channel: "足厥阴—足少阳",
        desc: "肝之余气化生胆汁，肝主疏泄助胆汁排泄；胆主决断，与肝主谋虑相配。",
        tip: "肝与胆同司疏泄与决断；情志不畅常同时影响肝的疏泄与胆的决断。",
    },
    {
        id: "pair-shen",
        zangId: "shen",
        fuId: "pangguang",
        zang: "肾",
        fu: "膀胱",
        channel: "足少阴—足太阳",
        desc: "肾主水、司气化，膀胱贮尿排尿赖肾气开合。",
        tip: "肾气不足可见小便频数、遗尿或尿少水肿，护理需观察尿量与排尿情况。",
    },
    {
        id: "pair-xinbao",
        zangId: "xinbao",
        fuId: "sanjiao",
        zang: "心包",
        fu: "三焦",
        channel: "手厥阴—手少阳",
        desc: "心包为心之外卫；三焦通行元气与水液。",
        tip: "心包不是五脏之一，但与三焦相表里，属于经络表里配属的补充。",
    },
];

function organDot(id: string) {
    const zang = ZANG_ITEMS.find((item) => item.id === id);
    if (zang) return { x: zang.x, y: zang.y, name: zang.name };
    const fu = FU_ITEMS.find((item) => item.id === id);
    if (fu) return { x: fu.x, y: fu.y, name: fu.name };
    return { x: 148, y: 94, name: "心包" };
}

export function ZangXiangWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const tabIndex = state.value === 1 ? 1 : state.value === 2 ? 2 : 0;
    const tabItems = tabIndex === 0 ? ZANG_ITEMS : FU_ITEMS;
    const stored = state.option ?? "";
    const effectiveId =
        tabIndex === 2
            ? PAIRS.some((item) => item.id === stored)
                ? stored
                : PAIRS[0].id
            : tabItems.some((item) => item.id === stored)
              ? stored
              : tabItems[0].id;

    const selectedZang =
        tabIndex === 0
            ? (ZANG_ITEMS.find((item) => item.id === effectiveId) ?? null)
            : null;
    const selectedFu =
        tabIndex === 1
            ? (FU_ITEMS.find((item) => item.id === effectiveId) ?? null)
            : null;
    const selectedPair =
        tabIndex === 2
            ? (PAIRS.find((item) => item.id === effectiveId) ?? PAIRS[0])
            : null;
    const entry = selectedZang ?? selectedFu;

    const switchTab = (index: number) => {
        const nextDefault =
            index === 0
                ? ZANG_ITEMS[0].id
                : index === 1
                  ? FU_ITEMS[0].id
                  : PAIRS[0].id;
        patch({ value: index, option: nextDefault, done: 1 });
    };

    const pairZang = selectedPair ? organDot(selectedPair.zangId) : null;
    const pairFu = selectedPair ? organDot(selectedPair.fuId) : null;

    return (
        <WidgetShell hint="切换五脏 / 六腑 / 表里，点身体里的脏腑看功能与“象”">
            <ModeTabs
                tabs={["五脏", "六腑", "表里关系"]}
                value={tabIndex}
                onPick={switchTab}
                label="藏象分类"
            />

            <svg
                viewBox="0 0 320 196"
                className="tcm-nur-svg"
                role="img"
                aria-label="藏象五脏六腑位置示意图"
            >
                <circle
                    cx="160"
                    cy="26"
                    r="14"
                    className="tcm-nur-body-outline"
                />
                <path
                    d="M130 48 Q160 36 190 48 L200 158 Q160 176 120 158 Z"
                    className="tcm-nur-body-outline"
                />
                <path d="M160 48 V164" className="tcm-nur-body-line" />

                {tabIndex === 0 &&
                    ZANG_ITEMS.map((item) => (
                        <DiagramNode
                            key={item.id}
                            x={item.x}
                            y={item.y}
                            label={item.name}
                            on={item.id === effectiveId}
                            onPick={() => patch({ option: item.id, done: 1 })}
                        />
                    ))}

                {tabIndex === 1 && (
                    <>
                        <path d="M198 110 H205" className="tcm-nur-body-line" />
                        {FU_ITEMS.map((item) => (
                            <DiagramNode
                                key={item.id}
                                x={item.x}
                                y={item.y}
                                label={item.name}
                                on={item.id === effectiveId}
                                onPick={() =>
                                    patch({ option: item.id, done: 1 })
                                }
                            />
                        ))}
                    </>
                )}

                {tabIndex === 2 && selectedPair && pairZang && pairFu && (
                    <>
                        <path
                            d={`M${pairZang.x} ${pairZang.y} L${pairFu.x} ${pairFu.y}`}
                            className="tcm-nur-pair-line"
                        />
                        <DiagramNode
                            x={pairZang.x}
                            y={pairZang.y}
                            label={pairZang.name}
                            on
                            onPick={() =>
                                patch({ option: selectedPair.id, done: 1 })
                            }
                        />
                        <DiagramNode
                            x={pairFu.x}
                            y={pairFu.y}
                            label={pairFu.name}
                            on
                            onPick={() =>
                                patch({ option: selectedPair.id, done: 1 })
                            }
                        />
                    </>
                )}

                <text x="160" y="188" className="tcm-nur-caption">
                    {tabIndex === 2
                        ? "连线 = 表里络属关系 · 示意图，非解剖位置"
                        : "示意图 · 非解剖比例；脏腑名称是功能概念"}
                </text>
            </svg>

            {tabIndex !== 2 && (
                <ChipRow
                    options={tabItems.map((item) => ({
                        id: item.id,
                        label: item.name,
                    }))}
                    value={effectiveId}
                    onPick={(id) => patch({ option: id, done: 1 })}
                />
            )}

            {tabIndex === 2 && (
                <div className="tcm-nur-pair-tabs">
                    {PAIRS.map((item) => {
                        const on = item.id === effectiveId;
                        return (
                            <button
                                type="button"
                                key={item.id}
                                className={`tcm-nur-tab ${on ? "on" : ""}`}
                                aria-pressed={on}
                                onClick={() =>
                                    patch({ option: item.id, done: 1 })
                                }
                            >
                                {item.zang}—{item.fu}
                            </button>
                        );
                    })}
                </div>
            )}

            {selectedPair && (
                <>
                    <div className="tcm-nur-panel">
                        <div className="tcm-nur-title-row">
                            <span className="tcm-nur-title">
                                {selectedPair.zang}与{selectedPair.fu}
                            </span>
                            <span className="tcm-nur-tag">
                                {selectedPair.channel}
                            </span>
                        </div>
                        <p className="tcm-nur-p">{selectedPair.desc}</p>
                        <Note tone="ok">
                            <b>关系要点：</b>
                            {selectedPair.tip}
                        </Note>
                    </div>
                    <Note>
                        <b>区分：</b>
                        表里关系指经络络属与生理功能的配合，不等于解剖位置相邻；心包附于五脏之外，与三焦相表里。
                    </Note>
                </>
            )}

            {entry && (
                <div className="tcm-nur-panel">
                    <div className="tcm-nur-title-row">
                        <span className="tcm-nur-title">{entry.name}</span>
                        <span className="tcm-nur-sub">{entry.epithet}</span>
                    </div>
                    <ul className="tcm-nur-list">
                        {entry.functions.map((text) => (
                            <li key={text}>{text}</li>
                        ))}
                    </ul>
                    <div className="tcm-nur-grid">
                        {entry.facts.map((fact) => (
                            <div className="tcm-nur-kv" key={fact.k}>
                                <span>{fact.k}</span>
                                <b>{fact.v}</b>
                            </div>
                        ))}
                    </div>
                    <Note>
                        <b>概念提示：</b>
                        {entry.note}
                    </Note>
                </div>
            )}
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 2. 九种体质                                                                 */
/* -------------------------------------------------------------------------- */

type Constitution = {
    id: string;
    name: string;
    short: string;
    features: string[];
    diet: string;
    life: string;
    emotion: string;
    caution: string;
};

const CONSTITUTIONS: Constitution[] = [
    {
        id: "pinghe",
        name: "平和质",
        short: "阴阳气血调和",
        features: [
            "体态适中，面色红润，精力充沛。",
            "睡眠、饮食、二便较规律，适应环境能力较好。",
        ],
        diet: "均衡多样、定时定量，不过饥过饱，少偏嗜。",
        life: "规律作息，劳逸结合，适度运动，顺应四时。",
        emotion: "心态平和，保持社交与兴趣爱好。",
        caution: "平和质也会因外感、情志、劳倦出现一时失调，仍需辨证看待。",
    },
    {
        id: "qixu",
        name: "气虚质",
        short: "元气不足，易疲乏",
        features: [
            "容易疲乏、气短懒言，说话声音偏低。",
            "稍活动就出汗（自汗），易感冒，舌淡脉弱。",
        ],
        diet: "益气健脾：山药、大枣、小米、莲子等，少食生冷油腻。",
        life: "避免过劳，保证睡眠，循序渐进运动，注意保暖。",
        emotion: "鼓励表达与支持，避免过度思虑耗气。",
        caution: "乏力、气短也可见于贫血、心肺疾病等，持续或加重应就医检查。",
    },
    {
        id: "yangxu",
        name: "阳虚质",
        short: "阳气不足，畏寒肢冷",
        features: [
            "畏寒怕冷、手足不温，喜热饮热食。",
            "面色偏白、大便偏溏、小便清长，舌淡胖。",
        ],
        diet: "温阳散寒：适量生姜、羊肉、桂圆等，少食冰饮和生冷瓜果。",
        life: "注意腰腹与足部保暖，适当晒太阳，避免久居寒湿。",
        emotion: "多鼓励陪伴，避免长期低落。",
        caution:
            "阴虚火旺、实热或湿热者不宜温补；怕冷伴水肿、体重明显变化应排查甲状腺、贫血等。",
    },
    {
        id: "yinxu",
        name: "阴虚质",
        short: "阴液亏少，虚热内生",
        features: [
            "手足心热、口干咽燥、夜间盗汗。",
            "心烦失眠、大便偏干，舌红少津。",
        ],
        diet: "滋阴润燥：银耳、百合、梨、黑芝麻等，少辛辣煎炸温燥。",
        life: "避免熬夜与高温大汗，居室凉爽湿润，保证睡眠。",
        emotion: "减少焦虑急躁，睡前放松。",
        caution:
            "滋阴食物多偏滋腻，脾胃虚弱、便溏者不宜过量；糖尿病等需兼顾饮食要求。",
    },
    {
        id: "tanshi",
        name: "痰湿质",
        short: "痰湿凝聚，身重困倦",
        features: [
            "形体偏胖、胸闷痰多、身体沉重困倦。",
            "口黏、舌苔白腻，大便偏黏。",
        ],
        diet: "健脾化湿：薏苡仁、赤小豆、冬瓜、白扁豆等，少肥甘甜腻。",
        life: "坚持适度有氧运动，避免久坐，居室干燥通风。",
        emotion: "鼓励参与活动，避免懒散少动。",
        caution: "孕妇、肾功能不全者食用薏苡仁等需先咨询医生；减重应循序渐进。",
    },
    {
        id: "shire",
        name: "湿热质",
        short: "湿热内蕴，口苦黏腻",
        features: [
            "口苦口黏、面部油腻、易生痤疮。",
            "身重困倦、大便黏滞、小便短黄，舌苔黄腻。",
        ],
        diet: "清热利湿：清淡饮食，适量绿豆、苦瓜、冬瓜、赤小豆；忌辛辣油腻及酒。",
        life: "规律运动，出汗后及时清洁，保持皮肤干爽，避免熬夜。",
        emotion: "保持心情舒畅，避免烦躁郁怒。",
        caution: "苦寒食物不宜久食过量，脾胃虚寒者慎用；皮肤感染或发热应就医。",
    },
    {
        id: "xueyu",
        name: "血瘀质",
        short: "血行不畅，肤色晦暗",
        features: [
            "肤色晦暗、唇甲青紫，易有瘀斑。",
            "身体固定刺痛，舌质紫暗或有瘀点。",
        ],
        diet: "活血化瘀：适量山楂、黑木耳、洋葱等，饮食清淡。",
        life: "适度运动，避免久坐与碰撞，注意安全。",
        emotion: "鼓励交流与放松，避免郁怒。",
        caution:
            "正在服抗凝、抗血小板药或有出血倾向者，食用活血食材及中药前须咨询医生；孕妇慎用活血之品。",
    },
    {
        id: "qiyu",
        name: "气郁质",
        short: "气机郁滞，情绪敏感",
        features: [
            "情绪低落或紧张、胸胁胀满、爱叹气。",
            "咽部异物感、睡眠差，脉弦。",
        ],
        diet: "疏肝解郁：适量柑橘、萝卜、玫瑰花茶等，饮食清淡规律。",
        life: "多户外活动、规律运动，保证睡眠，建立支持。",
        emotion: "主动倾听、共情疏导；持续低落应寻求专业帮助。",
        caution:
            "情绪低落持续两周以上、影响生活或有自伤想法，应立即寻求心理 / 精神专业帮助。",
    },
    {
        id: "tebing",
        name: "特禀质",
        short: "先天禀赋异常，易过敏",
        features: [
            "易打喷嚏、鼻塞、皮肤风团或湿疹。",
            "对药物、食物、花粉等易过敏。",
        ],
        diet: "益气固表、清淡均衡，避免已知过敏食物；新增食物谨慎。",
        life: "避过敏原，保持居室清洁通风，注意保暖。",
        emotion: "避免过度紧张，学会识别与应对过敏。",
        caution:
            "严重过敏反应（喉头紧缩、呼吸困难、全身风团、晕厥）立即急救就医；不要自行尝试偏方“脱敏”。",
    },
];

type ConstitutionQuizOption = {
    id: string;
    label: string;
    tendency: string;
    feedback: string;
};

type ConstitutionQuizQuestion = {
    id: string;
    stem: string;
    options: ConstitutionQuizOption[];
};

const CONSTITUTION_QUIZ: ConstitutionQuizQuestion[] = [
    {
        id: "cq1",
        stem: "最近一年，你最容易出现哪种状态？",
        options: [
            {
                id: "a",
                label: "精力较充沛，睡眠饮食较规律",
                tendency: "pinghe",
                feedback: "平和质多表现为阴阳气血调和、适应力较好。",
            },
            {
                id: "b",
                label: "容易疲乏、气短，稍动就出汗",
                tendency: "qixu",
                feedback: "气虚质常见疲乏、气短、自汗、易感冒。",
            },
            {
                id: "c",
                label: "手脚发凉、怕冷，喜欢热饮",
                tendency: "yangxu",
                feedback: "阳虚质常见畏寒肢冷、喜热饮食。",
            },
        ],
    },
    {
        id: "cq2",
        stem: "你的皮肤和口咽更接近哪种情况？",
        options: [
            {
                id: "a",
                label: "偏干、手足心热、口干咽燥",
                tendency: "yinxu",
                feedback: "阴虚质常见手足心热、口干咽燥、盗汗。",
            },
            {
                id: "b",
                label: "面部油腻、口苦口黏、易长痘",
                tendency: "shire",
                feedback: "湿热质常见口苦口黏、面部油腻、大便黏滞。",
            },
            {
                id: "c",
                label: "面色晦暗、易有瘀斑、唇甲偏暗",
                tendency: "xueyu",
                feedback: "血瘀质常见肤色晦暗、瘀斑、舌质紫暗。",
            },
        ],
    },
    {
        id: "cq3",
        stem: "身体与消化感觉更接近哪一项？",
        options: [
            {
                id: "a",
                label: "身体沉重、胸闷痰多、舌苔厚腻",
                tendency: "tanshi",
                feedback: "痰湿质常见形体偏胖、胸闷痰多、身重困倦。",
            },
            {
                id: "b",
                label: "情绪低落或紧张、胸胁胀、爱叹气",
                tendency: "qiyu",
                feedback: "气郁质常见情绪低落、胸胁胀满、善太息。",
            },
            {
                id: "c",
                label: "易打喷嚏、鼻塞、皮肤起风团或过敏",
                tendency: "tebing",
                feedback: "特禀质多见过敏倾向，如喷嚏、鼻塞、风团等。",
            },
        ],
    },
    {
        id: "cq4",
        stem: "平时的精力与睡眠整体如何？",
        options: [
            {
                id: "a",
                label: "精力稳定，适应季节变化",
                tendency: "pinghe",
                feedback: "平和质精力与睡眠通常较稳定，适应力较好。",
            },
            {
                id: "b",
                label: "易累、说话低声、容易感冒",
                tendency: "qixu",
                feedback: "气虚质常见声低懒言、易疲劳、易感冒。",
            },
            {
                id: "c",
                label: "易心烦失眠、夜间口干",
                tendency: "yinxu",
                feedback: "阴虚质常见心烦失眠、夜间口干。",
            },
        ],
    },
];

export function ConstitutionWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const current =
        CONSTITUTIONS.find((item) => item.id === state.option) ??
        CONSTITUTIONS[0];
    const answers = state.checks ?? [];
    const quizStep = Math.min(
        Math.max(state.step ?? 0, 0),
        CONSTITUTION_QUIZ.length,
    );
    const quizDone = quizStep >= CONSTITUTION_QUIZ.length;
    const question = quizDone ? null : CONSTITUTION_QUIZ[quizStep];
    const picked = question ? readAnswer(answers, quizStep) : null;
    const pickedOption =
        question?.options.find((item) => item.id === picked) ?? null;
    const pickedTendency = pickedOption
        ? (CONSTITUTIONS.find((item) => item.id === pickedOption.tendency) ??
          null)
        : null;
    const answeredCount = CONSTITUTION_QUIZ.filter(
        (_, index) => readAnswer(answers, index) !== null,
    ).length;

    const tally = new Map<string, number>();
    CONSTITUTION_QUIZ.forEach((item, index) => {
        const pickedId = readAnswer(answers, index);
        const option = item.options.find((entry) => entry.id === pickedId);
        if (!option) return;
        tally.set(option.tendency, (tally.get(option.tendency) ?? 0) + 1);
    });
    const topScore = Math.max(0, ...Array.from(tally.values()));
    const topConstitutions = CONSTITUTIONS.filter(
        (item) => topScore > 0 && (tally.get(item.id) ?? 0) === topScore,
    );

    return (
        <WidgetShell hint="点体质卡片看特征与调护方向，也可做 4 题小测">
            <SectionTitle
                title="九种体质"
                sub="平和质 + 八种偏颇体质 · 点选查看"
            />
            <div className="tcm-nur-const-grid">
                {CONSTITUTIONS.map((item) => {
                    const on = item.id === current.id;
                    return (
                        <button
                            type="button"
                            key={item.id}
                            className={`tcm-nur-const-card ${on ? "on" : ""}`}
                            aria-pressed={on}
                            onClick={() => patch({ option: item.id, done: 1 })}
                        >
                            <b>{item.name}</b>
                            <small>{item.short}</small>
                        </button>
                    );
                })}
            </div>

            <div className="tcm-nur-panel">
                <div className="tcm-nur-title-row">
                    <span className="tcm-nur-title">{current.name}</span>
                    <span className="tcm-nur-sub">{current.short}</span>
                </div>
                <ul className="tcm-nur-list">
                    {current.features.map((text) => (
                        <li key={text}>{text}</li>
                    ))}
                </ul>
                <div className="tcm-nur-grid one">
                    <div className="tcm-nur-kv">
                        <span>饮食调护</span>
                        <b>{current.diet}</b>
                    </div>
                    <div className="tcm-nur-kv">
                        <span>起居与运动</span>
                        <b>{current.life}</b>
                    </div>
                    <div className="tcm-nur-kv">
                        <span>情志调摄</span>
                        <b>{current.emotion}</b>
                    </div>
                </div>
                <Note tone="warn">
                    <b>注意：</b>
                    {current.caution}
                </Note>
                <Note>
                    <b>教学提示：</b>
                    体质辨识是辨证施护的参考，不等于临床诊断；体质相对稳定但可调护改善，调护需结合当前证候与医嘱，不能只凭体质套方案。
                </Note>
            </div>

            <div className="tcm-nur-panel">
                <div className="tcm-nur-quiz-head">
                    <b className="tcm-nur-title">4 题体质倾向小测</b>
                    <span className="tcm-nur-sub">
                        已答 {answeredCount} / {CONSTITUTION_QUIZ.length}
                    </span>
                </div>

                {quizDone ? (
                    <>
                        {topConstitutions.length > 0 ? (
                            <Note tone="ok">
                                <b>
                                    倾向提示：
                                    {topConstitutions
                                        .map((item) => item.name)
                                        .join("、")}
                                </b>
                                。你的选择较多指向
                                {topConstitutions
                                    .map((item) => `「${item.name}」`)
                                    .join("、")}
                                。这只是学习小测的倾向提示，不是体质鉴定或医学诊断；不能据此自行进补、用药或替代就医。
                            </Note>
                        ) : (
                            <Note tone="warn">
                                还没有完整作答，先完成 4 道小题再看倾向。
                            </Note>
                        )}
                        <div className="tcm-nur-btn-row">
                            {topConstitutions.map((item) => (
                                <button
                                    type="button"
                                    key={item.id}
                                    className="iw-btn ghost sm"
                                    onClick={() =>
                                        patch({ option: item.id, done: 1 })
                                    }
                                >
                                    查看{item.name}
                                </button>
                            ))}
                            <button
                                type="button"
                                className="iw-btn sm"
                                onClick={() =>
                                    patch({
                                        checks: [],
                                        step: 0,
                                        done: 1,
                                    })
                                }
                            >
                                重新测一次
                            </button>
                        </div>
                    </>
                ) : (
                    question && (
                        <>
                            <p className="tcm-nur-p">
                                <b>
                                    第 {quizStep + 1} 题：
                                    {question.stem}
                                </b>
                            </p>
                            <div className="tcm-nur-opts">
                                {question.options.map((option) => {
                                    const on = picked === option.id;
                                    return (
                                        <button
                                            type="button"
                                            key={option.id}
                                            className={`tcm-nur-opt ${
                                                on ? "on" : ""
                                            }`}
                                            disabled={picked !== null}
                                            onClick={() => {
                                                if (picked !== null) return;
                                                patch({
                                                    checks: writeAnswer(
                                                        answers,
                                                        quizStep,
                                                        option.id,
                                                    ),
                                                    done: 1,
                                                });
                                            }}
                                        >
                                            <span className="tcm-nur-opt-mark">
                                                {on ? "●" : "○"}
                                            </span>
                                            <span>{option.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {pickedOption && (
                                <>
                                    <Note tone="ok">
                                        <b>
                                            倾向提示：
                                            {pickedTendency?.name ??
                                                pickedOption.tendency}
                                        </b>
                                        {" · "}
                                        {pickedOption.feedback}
                                    </Note>
                                    <div className="tcm-nur-btn-row">
                                        <button
                                            type="button"
                                            className="iw-btn sm"
                                            onClick={() =>
                                                patch({
                                                    step: Math.min(
                                                        quizStep + 1,
                                                        CONSTITUTION_QUIZ.length,
                                                    ),
                                                })
                                            }
                                        >
                                            {quizStep >=
                                            CONSTITUTION_QUIZ.length - 1
                                                ? "查看倾向 →"
                                                : "下一题 →"}
                                        </button>
                                    </div>
                                </>
                            )}
                        </>
                    )
                )}
            </div>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 3. 情志护理                                                                 */
/* -------------------------------------------------------------------------- */

type EmotionItem = {
    id: string;
    emotion: string;
    organId: "gan" | "xin" | "pi" | "fei" | "shen";
    organ: string;
    qi: string;
    body: string;
    tip: string;
};

const EMOTIONS: EmotionItem[] = [
    {
        id: "nu",
        emotion: "怒",
        organId: "gan",
        organ: "肝",
        qi: "怒则气上",
        body: "过怒伤肝，气机上逆，可见头胀头痛、面红目赤、胁痛、烦躁易怒。",
        tip: "先稳定情绪、避免争执；引导合理表达，必要时暂离刺激环境。",
    },
    {
        id: "xi",
        emotion: "喜",
        organId: "xin",
        organ: "心",
        qi: "喜则气缓（过喜则气涣）",
        body: "适度喜悦有助气血和畅；暴喜过度可伤心神，见心悸、失眠、心神不宁。",
        tip: "正常喜悦无需干预；避免过度兴奋刺激，尤其心血管疾病患者。",
    },
    {
        id: "si",
        emotion: "思",
        organId: "pi",
        organ: "脾",
        qi: "思则气结",
        body: "思虑过度伤脾，气机郁结，可见食欲不振、腹胀、乏力、失眠多梦。",
        tip: "减少反复思虑，规律作息与进食；引导把担忧说出来并安排放松活动。",
    },
    {
        id: "you",
        emotion: "忧（悲）",
        organId: "fei",
        organ: "肺",
        qi: "悲则气消、忧则气郁",
        body: "过度忧伤悲恸伤肺，可见气短、叹息、声低懒言、易感冒。",
        tip: "倾听陪伴、允许表达；情绪低落持续两周以上或影响生活应转介心理专业人员。",
    },
    {
        id: "kong",
        emotion: "恐",
        organId: "shen",
        organ: "肾",
        qi: "恐则气下",
        body: "过度恐惧伤肾，气机下陷，可见腰膝酸软、二便失禁、面色苍白。",
        tip: "提供安全感与清晰信息，陪伴支持；避免突然惊吓。",
    },
    {
        id: "jing",
        emotion: "惊",
        organId: "xin",
        organ: "心（胆）",
        qi: "惊则气乱",
        body: "突然受惊可致心神不宁、心慌、失眠；惊多与心、胆相关。",
        tip: "先安抚、稳定环境，解释突发情况；反复惊恐发作需专业评估。",
    },
];

const EMOTION_ORGANS = [
    { id: "gan", name: "肝", emotion: "怒", x: 70, y: 58 },
    { id: "xin", name: "心", emotion: "喜/惊", x: 160, y: 32 },
    { id: "pi", name: "脾", emotion: "思", x: 238, y: 106 },
    { id: "fei", name: "肺", emotion: "忧/悲", x: 96, y: 140 },
    { id: "shen", name: "肾", emotion: "恐", x: 224, y: 140 },
] as const;

type EmotionMethod = {
    name: string;
    short: string;
    how: string;
    example: string;
    caution: string;
};

const EMOTION_METHODS: EmotionMethod[] = [
    {
        name: "以情胜情",
        short: "用一种情志纠正另一种过激情志",
        how: "依据五行相胜：悲胜怒、恐胜喜、怒胜思、喜胜忧、思胜恐，须由专业人员把握、适度实施。",
        example:
            "患者因怒而气逆烦躁时，可在情绪稍稳后引导其表达感受、转换注意；不是故意激怒或吓唬患者。",
        caution:
            "必须适度、有分寸，不能给患者造成新的强烈刺激；对情绪极度低落或有自伤风险者，慎用刺激性方法，应及时评估并请专业人员介入。",
    },
    {
        name: "释疑解惑",
        short: "解释疾病与治疗疑问，消除顾虑",
        how: "用通俗语言说明病情、检查、治疗与护理配合要点，针对患者最担心的问题逐一回应。",
        example:
            "术前患者担心疼痛：解释麻醉与镇痛方案、术前配合要点，请医生补充专业问题，避免含糊其辞。",
        caution:
            "避免过度保证（“肯定没事”）或恐吓；超出护理权限的问题请医生解释。",
    },
    {
        name: "移情易性",
        short: "转移注意力，改变不良情绪",
        how: "通过听音乐、书画、散步、手工、谈心、呼吸放松等方式，帮助患者从负性情绪中暂时抽离。",
        example:
            "慢病低落患者：结合体力与兴趣安排音乐、散步或病友交流，并鼓励家属参与支持性陪伴。",
        caution:
            "活动强度与时间需结合病情；严重抑郁或急性心理危机不能只靠转移注意力。",
    },
    {
        name: "顺情从欲",
        short: "顺应合理需求与意愿",
        how: "在不违背医疗原则的前提下，顺应患者合理的心理需求与生活意愿，减少挫败与对抗。",
        example:
            "在病情允许与病区制度范围内，安排家属探视、调整饮食偏好或作息，让患者感到被尊重。",
        caution: "不是无原则迁就；涉及治疗安全与医嘱时，应耐心解释并坚持原则。",
    },
];

type EmotionScenario = {
    id: string;
    name: string;
    brief: string;
    methods: string[];
    steps: string[];
    avoid: string;
    redFlag: string;
};

const EMOTION_SCENARIOS: EmotionScenario[] = [
    {
        id: "preop",
        name: "术前焦虑",
        brief: "患者反复询问手术风险、担心疼痛，入睡困难。",
        methods: ["释疑解惑", "移情易性", "顺情从欲"],
        steps: [
            "先倾听并确认担忧：“您最担心的是哪一部分？”",
            "用通俗语言解释麻醉、镇痛与术前配合要点，请医生补充专业问题。",
            "教腹式呼吸或放松练习，在制度允许范围内安排家属陪伴。",
            "必要时联系医生评估焦虑程度，按医嘱处理。",
        ],
        avoid: "不要用“没事、肯定不疼”过度保证，也不要恐吓、催促或表现出不耐烦。",
        redFlag:
            "若出现惊恐发作、严重失眠、拒绝治疗或自伤念头，及时报告医生并请心理 / 精神专业人员评估。",
    },
    {
        id: "chronic",
        name: "慢病低落",
        brief: "长期患病后情绪低落、兴趣减少、不愿活动。",
        methods: ["移情易性", "释疑解惑", "顺情从欲"],
        steps: [
            "先共情：“长期坚持治疗确实不容易，您愿意说说最近的感受吗？”",
            "一起设定小目标，安排患者喜欢的音乐、散步、手工或社交活动。",
            "解释病情与康复预期时客观具体，避免空泛安慰或夸大。",
            "鼓励家属参与支持性陪伴，观察睡眠、食欲与社交变化。",
        ],
        avoid: "不要简单说“想开点”“别人更严重”，也不要把低落都归为“想太多”。",
        redFlag:
            "情绪低落持续两周以上、明显影响生活，或出现自伤 / 自杀想法时，立即按机构流程报告并转介心理 / 精神专业人员，必要时联系急救。",
    },
    {
        id: "anger",
        name: "愤怒",
        brief: "患者因等待、疼痛或沟通不畅而情绪激动、指责医护。",
        methods: ["释疑解惑", "移情易性", "以情胜情"],
        steps: [
            "保持冷静，先确保自身与患者安全，避免争辩或刺激。",
            "倾听并复述诉求，确认具体问题（疼痛、等待、费用等）。",
            "对能解决的问题及时回应并说明下一步；不能立即解决时解释原因。",
            "待情绪稍缓后引导深呼吸、暂离刺激环境或安排安静沟通。",
        ],
        avoid: "不要以怒制怒、讽刺或当众批评；以情胜情不可故意激惹或制造强烈刺激。",
        redFlag:
            "出现暴力威胁、自伤伤人风险，或伴胸痛、剧烈头痛等躯体症状时，立即呼叫支援 / 医生并按急救流程处理。",
    },
    {
        id: "worry",
        name: "思虑过度",
        brief: "患者反复思虑病情、家庭与经济问题，食欲下降、睡不安。",
        methods: ["释疑解惑", "移情易性", "顺情从欲"],
        steps: [
            "安排安静时间倾听，帮助患者把担忧逐条说清。",
            "区分可控与不可控问题，与医生一起解释可执行的下一步。",
            "引导规律进食与作息，安排放松活动与适度交流。",
            "必要时联系社工或家属协助实际困难。",
        ],
        avoid: "不要打断或评价“别想了”，也不要作超出权限的承诺。",
        redFlag:
            "若出现持续失眠、明显消瘦、绝望感或自伤想法，及时报告并请专业评估。",
    },
];

export function EmotionWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const activeEmotion =
        EMOTIONS.find((item) => item.id === state.option) ?? EMOTIONS[0];
    const methodIndex =
        typeof state.value === "number" &&
        state.value >= 0 &&
        state.value < EMOTION_METHODS.length
            ? Math.floor(state.value)
            : 0;
    const method = EMOTION_METHODS[methodIndex] ?? EMOTION_METHODS[0];
    const checks = state.checks ?? [];
    const scenario =
        EMOTION_SCENARIOS.find((item) => checks.includes(item.id)) ??
        EMOTION_SCENARIOS[0];
    const scenarioStep = Math.min(
        Math.max(state.step ?? 0, 0),
        scenario.steps.length - 1,
    );

    const pickOrgan = (organId: string) => {
        const hit = EMOTIONS.find((item) => item.organId === organId);
        if (hit) patch({ option: hit.id, done: 1 });
    };

    return (
        <WidgetShell hint="点七情、护理方法或情境，查看对应关系与沟通示例">
            <SectionTitle title="七情与脏腑" sub="点情志或脏腑节点" />
            <ChipRow
                options={EMOTIONS.map((item) => ({
                    id: item.id,
                    label: item.emotion,
                    sub: `伤${item.organ}`,
                }))}
                value={activeEmotion.id}
                onPick={(id) => patch({ option: id, done: 1 })}
            />

            <svg
                viewBox="0 0 320 190"
                className="tcm-nur-svg"
                role="img"
                aria-label="七情与五脏关系示意图"
            >
                {EMOTION_ORGANS.map((organ) => (
                    <line
                        key={organ.id}
                        x1="160"
                        y1="88"
                        x2={organ.x}
                        y2={organ.y}
                        className={`tcm-nur-link ${
                            activeEmotion.organId === organ.id ? "on" : ""
                        }`}
                    />
                ))}
                <circle cx="160" cy="88" r="20" className="tcm-nur-hub" />
                <text x="160" y="88" className="tcm-nur-hub-label">
                    七情
                </text>
                {EMOTION_ORGANS.map((organ) => {
                    const on = activeEmotion.organId === organ.id;
                    return (
                        <g
                            key={organ.id}
                            className={`tcm-nur-node ${on ? "on" : ""}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`${organ.name}，在志为${organ.emotion}`}
                            aria-pressed={on}
                            onClick={() => pickOrgan(organ.id)}
                            onKeyDown={keyActivate(() => pickOrgan(organ.id))}
                        >
                            <circle
                                cx={organ.x}
                                cy={organ.y}
                                r="26"
                                fill="transparent"
                            />
                            {on && (
                                <circle
                                    cx={organ.x}
                                    cy={organ.y}
                                    r="27"
                                    className="tcm-nur-node-ring"
                                />
                            )}
                            <circle
                                cx={organ.x}
                                cy={organ.y}
                                r="21"
                                className="tcm-nur-node-dot"
                            />
                            <text
                                x={organ.x}
                                y={organ.y - 5}
                                className="tcm-nur-node-label"
                            >
                                {organ.name}
                            </text>
                            <text
                                x={organ.x}
                                y={organ.y + 8}
                                className="tcm-nur-organ-emo"
                            >
                                {organ.emotion}
                            </text>
                        </g>
                    );
                })}
                <text x="160" y="182" className="tcm-nur-caption">
                    情志过极 → 气机紊乱 → 伤及相应脏腑（示意）
                </text>
            </svg>

            <div className="tcm-nur-panel">
                <div className="tcm-nur-title-row">
                    <span className="tcm-nur-title">
                        {activeEmotion.emotion} · 伤{activeEmotion.organ}
                    </span>
                    <span className="tcm-nur-tag">{activeEmotion.qi}</span>
                </div>
                <p className="tcm-nur-p">{activeEmotion.body}</p>
                <Note tone="ok">
                    <b>护理提示：</b>
                    {activeEmotion.tip}
                </Note>
                <Note>
                    七情是人对客观事物的正常情绪反应，不一定致病；只有突然、强烈或长期持久的情志刺激，超过机体调节能力时才成为致病因素。
                </Note>
            </div>

            <SectionTitle title="情志护理四法" sub="点选查看做法、示例与注意" />
            <div className="tcm-nur-method-grid">
                {EMOTION_METHODS.map((item, index) => {
                    const on = methodIndex === index;
                    return (
                        <button
                            type="button"
                            key={item.name}
                            className={`tcm-nur-method ${on ? "on" : ""}`}
                            aria-pressed={on}
                            onClick={() => patch({ value: index, done: 1 })}
                        >
                            <b>{item.name}</b>
                            <small>{item.short}</small>
                        </button>
                    );
                })}
            </div>

            <div className="tcm-nur-panel">
                <div className="tcm-nur-title-row">
                    <span className="tcm-nur-title">{method.name}</span>
                    <span className="tcm-nur-sub">{method.short}</span>
                </div>
                <div className="tcm-nur-block">
                    <span className="tcm-nur-block-title">怎么做</span>
                    <p className="tcm-nur-p">{method.how}</p>
                </div>
                <div className="tcm-nur-block">
                    <span className="tcm-nur-block-title">示例</span>
                    <p className="tcm-nur-p">{method.example}</p>
                </div>
                <Note tone="warn">
                    <b>注意：</b>
                    {method.caution}
                </Note>
            </div>

            <SectionTitle
                title="情境沟通示例"
                sub="点选情境，逐步展开沟通要点"
            />
            <div className="tcm-nur-scn-grid">
                {EMOTION_SCENARIOS.map((item) => {
                    const on = item.id === scenario.id;
                    return (
                        <button
                            type="button"
                            key={item.id}
                            className={`tcm-nur-scn ${on ? "on" : ""}`}
                            aria-pressed={on}
                            onClick={() =>
                                patch({
                                    checks: [item.id],
                                    step: 0,
                                    done: 1,
                                })
                            }
                        >
                            {item.name}
                        </button>
                    );
                })}
            </div>

            <div className="tcm-nur-panel">
                <div className="tcm-nur-title-row">
                    <span className="tcm-nur-title">{scenario.name}</span>
                    <span className="tcm-nur-sub">{scenario.brief}</span>
                </div>
                <div className="tcm-nur-tags">
                    {scenario.methods.map((name) => (
                        <span className="tcm-nur-tag" key={name}>
                            {name}
                        </span>
                    ))}
                </div>
                <ol className="tcm-nur-steps">
                    {scenario.steps
                        .slice(0, scenarioStep + 1)
                        .map((text, index) => (
                            <li key={text}>
                                <span>{index + 1}</span>
                                <p>{text}</p>
                            </li>
                        ))}
                </ol>
                <div className="tcm-nur-step-foot">
                    <span>
                        沟通要点 {scenarioStep + 1} / {scenario.steps.length}
                    </span>
                    <div className="tcm-nur-btn-row">
                        <button
                            type="button"
                            className="iw-btn ghost sm"
                            disabled={scenarioStep === 0}
                            onClick={() => patch({ step: 0 })}
                        >
                            重看
                        </button>
                        <button
                            type="button"
                            className="iw-btn sm"
                            disabled={scenarioStep >= scenario.steps.length - 1}
                            onClick={() =>
                                patch({
                                    step: Math.min(
                                        scenarioStep + 1,
                                        scenario.steps.length - 1,
                                    ),
                                })
                            }
                        >
                            {scenarioStep >= scenario.steps.length - 1
                                ? "已看完 ✓"
                                : "下一步 →"}
                        </button>
                    </div>
                </div>
                <Note tone="warn">
                    <b>避免：</b>
                    {scenario.avoid}
                </Note>
                <Note tone="bad">
                    <b>风险升级：</b>
                    {scenario.redFlag}
                </Note>
            </div>

            <Note tone="bad">
                <b>危机提示：</b>
                若出现自伤 /
                自杀想法、严重抑郁、幻觉或暴力风险，立即按机构流程报告医生并请心理
                /
                精神专业人员评估，必要时联系急救；情志护理不能替代专业评估与治疗。
            </Note>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 4. 食疗原则与饮食宜忌                                                        */
/* -------------------------------------------------------------------------- */

type DietNature = {
    id: string;
    name: string;
    kind: "四气" | "五味";
    summary: string;
    action: string;
    foods: string;
    caution: string;
};

const DIET_NATURES: DietNature[] = [
    {
        id: "han",
        name: "寒",
        kind: "四气",
        summary: "清热、生津、解毒",
        action: "清热泻火、生津止渴、解毒",
        foods: "绿豆、冬瓜、苦瓜、梨",
        caution: "脾胃虚寒、容易腹泻者不宜过量食用。",
    },
    {
        id: "re",
        name: "热",
        kind: "四气",
        summary: "温中散寒、助阳",
        action: "温中散寒、通阳（食物作用较药物温和）",
        foods: "辣椒、花椒、羊肉（适量）",
        caution:
            "阴虚火旺、实热、出血倾向者少食；辛辣刺激胃黏膜，胃肠不适者慎用。",
    },
    {
        id: "wen",
        name: "温",
        kind: "四气",
        summary: "温中、散寒、助阳",
        action: "温中散寒、健脾暖胃",
        foods: "生姜、葱白、桂圆、羊肉（适量）",
        caution: "阴虚火旺、口干咽燥、易上火者不宜多食。",
    },
    {
        id: "liang",
        name: "凉",
        kind: "四气",
        summary: "清热、润燥",
        action: "清热润燥、生津（作用较寒性缓和）",
        foods: "梨、黄瓜、莲藕、冬瓜",
        caution: "脾胃虚寒者不宜大量生食；生冷食物注意食品卫生。",
    },
    {
        id: "suan",
        name: "酸",
        kind: "五味",
        summary: "收敛固涩",
        action: "收敛、固涩、生津",
        foods: "乌梅、山楂、柠檬",
        caution: "胃酸过多、龋齿者不宜过量；酸性食物注意口腔清洁。",
    },
    {
        id: "ku",
        name: "苦",
        kind: "五味",
        summary: "清热燥湿",
        action: "清热、燥湿、降泄",
        foods: "苦瓜、苦菊、莲子心（少量）",
        caution: "苦寒易伤脾胃，脾胃虚寒者不宜久食多食。",
    },
    {
        id: "gan",
        name: "甘",
        kind: "五味",
        summary: "补益、和中、缓急",
        action: "补益气血、和中缓急",
        foods: "山药、大枣、蜂蜜、小米",
        caution:
            "甘味多易助湿，湿盛、痰湿者不宜过量；血糖异常者注意总量并遵医嘱。",
    },
    {
        id: "xin",
        name: "辛",
        kind: "五味",
        summary: "发散、行气、活血",
        action: "发散解表、行气行血",
        foods: "生姜、葱、蒜、薄荷（少量）",
        caution:
            "辛散耗气，阴虚火旺、出汗多、出血倾向者慎用；刺激性食物注意胃肠耐受。",
    },
    {
        id: "xian",
        name: "咸",
        kind: "五味",
        summary: "软坚、润下",
        action: "软坚散结、润下",
        foods: "海带、紫菜、海藻（适量）",
        caution:
            "高血压、肾病、水肿者需控制盐分摄入并遵医嘱；海产品过敏者避免。",
    },
];

type PlateLevel = "宜" | "适量" | "少";
type PlateKey = "grain" | "veg" | "fruit" | "meat";

type DietPattern = {
    id: string;
    name: string;
    full: string;
    tagline: string;
    direction: string;
    foods: string;
    avoid: string;
    life: string;
    caution: string;
    plate: Record<PlateKey, PlateLevel>;
};

const DIET_PATTERNS: DietPattern[] = [
    {
        id: "qixu",
        name: "气虚",
        full: "气虚质 / 气虚证",
        tagline: "益气健脾，少食生冷油腻",
        direction:
            "益气健脾、扶正培元；饮食温软易消化，少食生冷、油腻、过硬食物。",
        foods: "山药、大枣、小米、莲子、瘦肉、鸡蛋（均衡搭配）",
        avoid: "冰饮、大量生冷瓜果、过于油腻及难消化食物",
        life: "避免过劳，保证睡眠，循序渐进运动；注意保暖防外感。",
        caution:
            "乏力、气短也可能由贫血、心肺疾病等引起，持续或加重应就医；进补不宜滋腻峻补。",
        plate: { grain: "宜", veg: "宜", fruit: "适量", meat: "宜" },
    },
    {
        id: "yangxu",
        name: "阳虚",
        full: "阳虚质 / 阳虚证",
        tagline: "温阳散寒，忌生冷",
        direction: "温阳散寒、益气温补；选择温热熟食，少量多餐，避免寒凉伤阳。",
        foods: "生姜、羊肉（适量）、桂圆、韭菜、熟制蔬菜",
        avoid: "冰镇饮料、生冷瓜果、大量寒凉食物",
        life: "注意腰腹与足部保暖，适当晒太阳，避免久居寒湿环境。",
        caution:
            "阴虚火旺、实热或湿热者不宜温补；怕冷伴水肿、体重变化等应排查甲状腺、贫血等。",
        plate: { grain: "宜", veg: "宜", fruit: "少", meat: "宜" },
    },
    {
        id: "yinxu",
        name: "阴虚",
        full: "阴虚质 / 阴虚证",
        tagline: "滋阴润燥，少辛辣煎炸",
        direction:
            "滋阴润燥、生津养液；饮食甘凉滋润，避免辛辣、温燥、煎炸及酒。",
        foods: "银耳、百合、梨、黑芝麻、鸭肉（适量）",
        avoid: "辣椒、烧烤煎炸、羊肉等温燥食物及酒",
        life: "避免熬夜与高温大汗，居室凉爽湿润，保证睡眠。",
        caution:
            "滋阴食物多偏滋腻，脾胃虚弱、便溏者不宜过量；糖尿病等需兼顾饮食要求。",
        plate: { grain: "适量", veg: "宜", fruit: "宜", meat: "适量" },
    },
    {
        id: "shire",
        name: "湿热",
        full: "湿热质 / 湿热证",
        tagline: "清热利湿，清淡忌酒",
        direction:
            "清热利湿；饮食清淡，控制总量，忌肥甘厚味、油炸、辛辣及酒类。",
        foods: "绿豆、冬瓜、苦瓜（适量）、赤小豆、薏苡仁（适量）",
        avoid: "油炸烧烤、甜腻食物、辛辣刺激及酒类",
        life: "规律运动，出汗后及时清洁，保持皮肤干爽，避免熬夜。",
        caution:
            "苦寒食物不宜久食过量，脾胃虚寒者慎用；皮肤感染、发热或尿路症状应就医。",
        plate: { grain: "适量", veg: "宜", fruit: "适量", meat: "少" },
    },
    {
        id: "tanshi",
        name: "痰湿",
        full: "痰湿质 / 痰湿证",
        tagline: "健脾化湿，少肥甘甜腻",
        direction:
            "健脾化痰、祛湿；饮食清淡，减少甜腻与精制碳水，控制总热量并细嚼慢咽。",
        foods: "薏苡仁、赤小豆、冬瓜、白扁豆、山药",
        avoid: "肥肉、油炸、甜腻糕点、含糖饮料及过量夜宵",
        life: "坚持适度有氧运动，避免久坐，居室干燥通风。",
        caution:
            "孕妇、肾功能不全者食用薏苡仁等需先咨询医生；减重应循序渐进，不可过度节食。",
        plate: { grain: "宜", veg: "宜", fruit: "少", meat: "少" },
    },
];

const PLATE_SEGMENTS: {
    key: PlateKey;
    name: string;
    d: string;
    x: number;
    y: number;
}[] = [
    {
        key: "grain",
        name: "五谷",
        d: "M160 98 L92 98 A68 68 0 0 1 160 30 Z",
        x: 122,
        y: 66,
    },
    {
        key: "veg",
        name: "五菜",
        d: "M160 98 L160 30 A68 68 0 0 1 228 98 Z",
        x: 198,
        y: 66,
    },
    {
        key: "fruit",
        name: "五果",
        d: "M160 98 L228 98 A68 68 0 0 1 160 166 Z",
        x: 198,
        y: 130,
    },
    {
        key: "meat",
        name: "五畜",
        d: "M160 98 L160 166 A68 68 0 0 1 92 98 Z",
        x: 122,
        y: 130,
    },
];

function plateLevelClass(level: PlateLevel) {
    if (level === "宜") return "yi";
    if (level === "少") return "shao";
    return "shi";
}

type DietQuizOption = {
    id: string;
    label: string;
    ok: boolean;
    feedback: string;
};

type DietQuizQuestion = {
    id: string;
    stem: string;
    options: DietQuizOption[];
};

const DIET_QUIZ: DietQuizQuestion[] = [
    {
        id: "dq1",
        stem: "阳虚质 / 阳虚证，饮食方向更合适的是？",
        options: [
            {
                id: "a",
                label: "适量温性食物（如生姜、羊肉），少食生冷",
                ok: true,
                feedback:
                    "阳虚宜温阳散寒，注意保暖，少食生冷；具体饮食仍需结合病情与医嘱。",
            },
            {
                id: "b",
                label: "多喝冰镇饮料，多吃生冷瓜果",
                ok: false,
                feedback: "生冷寒凉易伤阳气，阳虚者不宜。",
            },
            {
                id: "c",
                label: "长期只吃寒凉清热食物",
                ok: false,
                feedback: "寒凉食物清热，但不适合阳虚畏寒者长期大量食用。",
            },
        ],
    },
    {
        id: "dq2",
        stem: "湿热质人群，日常饮食更应注意？",
        options: [
            {
                id: "a",
                label: "清淡饮食，少食肥甘厚味、辛辣及酒类",
                ok: true,
                feedback: "湿热宜清热利湿，清淡饮食，忌肥甘厚味、辛辣及酒。",
            },
            {
                id: "b",
                label: "多吃油炸、甜腻食物以进补",
                ok: false,
                feedback: "肥甘厚味、油炸甜腻易助湿生热，湿热者应少食。",
            },
            {
                id: "c",
                label: "每日饮酒以助阳化湿",
                ok: false,
                feedback: "酒类易助湿生热，湿热者应忌酒。",
            },
        ],
    },
    {
        id: "dq3",
        stem: "关于四气五味与食疗，下列说法正确的是？",
        options: [
            {
                id: "a",
                label: "苦味多能清热燥湿，甘味多能补益缓急",
                ok: true,
                feedback:
                    "四气寒热温凉，五味酸苦甘辛咸；苦清热燥湿，甘补益和中缓急。",
            },
            {
                id: "b",
                label: "食疗可以替代降糖药、降压药",
                ok: false,
                feedback: "食疗是辅助手段，不能替代规范药物和现代医学治疗。",
            },
            {
                id: "c",
                label: "只要是好东西，所有体质都适合多吃",
                ok: false,
                feedback: "食物也有性味宜忌，应辨证施食、因人因时因地制宜。",
            },
        ],
    },
];

export function DietWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const tab = state.value === 1 ? 1 : state.value === 2 ? 2 : 0;
    const nature =
        DIET_NATURES.find((item) => item.id === state.option) ??
        DIET_NATURES[0];
    const pattern =
        DIET_PATTERNS.find((item) => item.id === state.option) ??
        DIET_PATTERNS[0];
    const answers = state.checks ?? [];
    const quizStep = Math.min(Math.max(state.step ?? 0, 0), DIET_QUIZ.length);
    const quizDone = quizStep >= DIET_QUIZ.length;
    const question = quizDone ? null : DIET_QUIZ[quizStep];
    const picked = question ? readAnswer(answers, quizStep) : null;
    const pickedOption =
        question?.options.find((item) => item.id === picked) ?? null;
    const correctOption = question?.options.find((item) => item.ok) ?? null;
    const correctCount = DIET_QUIZ.reduce((total, item, index) => {
        const pickedId = readAnswer(answers, index);
        const option = item.options.find((entry) => entry.id === pickedId);
        return total + (option?.ok ? 1 : 0);
    }, 0);

    return (
        <WidgetShell hint="切换四气五味 / 辨证食养 / 小测，查看宜忌与提醒">
            <ModeTabs
                tabs={["四气五味", "辨证食养", "饮食小测"]}
                value={tab}
                onPick={(index) => patch({ value: index })}
                label="食疗学习模式"
            />

            {tab === 0 && (
                <>
                    <ChipRow
                        options={DIET_NATURES.map((item) => ({
                            id: item.id,
                            label: item.name,
                            sub: item.kind,
                        }))}
                        value={nature.id}
                        onPick={(id) => patch({ option: id, done: 1 })}
                    />
                    <div className="tcm-nur-panel">
                        <div className="tcm-nur-title-row">
                            <span className="tcm-nur-title">{nature.name}</span>
                            <span className="tcm-nur-tag">{nature.kind}</span>
                            <span className="tcm-nur-sub">
                                {nature.summary}
                            </span>
                        </div>
                        <div className="tcm-nur-grid">
                            <div className="tcm-nur-kv">
                                <span>主要作用</span>
                                <b>{nature.action}</b>
                            </div>
                            <div className="tcm-nur-kv">
                                <span>常见食物（示例）</span>
                                <b>{nature.foods}</b>
                            </div>
                        </div>
                        <Note tone="warn">
                            <b>提醒：</b>
                            {nature.caution}
                        </Note>
                    </div>
                    <Note>
                        四气：寒、热、温、凉（另有平性）；五味：酸、苦、甘、辛、咸。性味需结合体质与证候，不可偏嗜。
                    </Note>
                </>
            )}

            {tab === 1 && (
                <>
                    <ChipRow
                        options={DIET_PATTERNS.map((item) => ({
                            id: item.id,
                            label: item.name,
                            sub: "质 / 证",
                        }))}
                        value={pattern.id}
                        onPick={(id) => patch({ option: id, done: 1 })}
                    />

                    <svg
                        viewBox="0 0 320 200"
                        className="tcm-nur-svg"
                        role="img"
                        aria-label={`${pattern.name}食养示意盘：五谷为养，五菜为充，五果为助，五畜为益；${pattern.name}宜忌见下方说明`}
                    >
                        <circle
                            cx="160"
                            cy="98"
                            r="76"
                            className="tcm-nur-plate-rim"
                        />
                        {PLATE_SEGMENTS.map((segment) => {
                            const level = pattern.plate[segment.key];
                            const levelClass = plateLevelClass(level);
                            return (
                                <g key={segment.key}>
                                    <path
                                        d={segment.d}
                                        className={`tcm-nur-sector lv-${levelClass}`}
                                    />
                                    <text
                                        x={segment.x}
                                        y={segment.y}
                                        className="tcm-nur-sector-label"
                                    >
                                        {segment.name}
                                    </text>
                                    <text
                                        x={segment.x}
                                        y={segment.y + 15}
                                        className={`tcm-nur-level ${levelClass}`}
                                    >
                                        {level}
                                    </text>
                                </g>
                            );
                        })}
                        <circle
                            cx="160"
                            cy="98"
                            r="25"
                            className="tcm-nur-plate-center"
                        />
                        <text x="160" y="95" className="tcm-nur-hub-label">
                            脾胃
                        </text>
                        <text x="160" y="107" className="tcm-nur-hub-sub">
                            后天之本
                        </text>
                        <text x="160" y="190" className="tcm-nur-caption">
                            五谷为养 · 五果为助 · 五畜为益 · 五菜为充（示意）
                        </text>
                    </svg>

                    <div className="tcm-nur-panel">
                        <div className="tcm-nur-title-row">
                            <span className="tcm-nur-title">
                                {pattern.full}
                            </span>
                            <span className="tcm-nur-sub">
                                {pattern.tagline}
                            </span>
                        </div>
                        <div className="tcm-nur-block">
                            <span className="tcm-nur-block-title">
                                饮食方向
                            </span>
                            <p className="tcm-nur-p">{pattern.direction}</p>
                        </div>
                        <div className="tcm-nur-grid">
                            <div className="tcm-nur-kv">
                                <span>宜选食材（示例）</span>
                                <b>{pattern.foods}</b>
                            </div>
                            <div className="tcm-nur-kv">
                                <span>少食 / 避免</span>
                                <b>{pattern.avoid}</b>
                            </div>
                        </div>
                        <p className="tcm-nur-p">
                            <b>起居情志：</b>
                            {pattern.life}
                        </p>
                        <Note tone="warn">
                            <b>注意：</b>
                            {pattern.caution}
                        </Note>
                    </div>

                    <Note>
                        <b>食物类别：</b>
                        五谷为养（谷物薯类）、五果为助（水果）、五畜为益（肉蛋奶豆）、五菜为充（蔬菜），搭配均衡比单一“进补”更重要。
                    </Note>
                    <Note tone="warn">
                        <b>重要提醒：</b>
                        以上仅作中医食疗原则学习，不构成个体化处方；食疗不能替代药物和规范治疗。食物过敏者应严格回避过敏原；糖尿病、肾病、心衰、吞咽障碍、孕哺期及儿童等，应优先遵从医生或营养师的个体化饮食方案，注意食品卫生与安全。
                    </Note>
                </>
            )}

            {tab === 2 && (
                <div className="tcm-nur-panel">
                    <div className="tcm-nur-quiz-head">
                        <b className="tcm-nur-title">饮食小测</b>
                        <span className="tcm-nur-sub">
                            {quizDone
                                ? `共 ${DIET_QUIZ.length} 题`
                                : `第 ${quizStep + 1} / ${DIET_QUIZ.length} 题`}
                        </span>
                    </div>

                    {quizDone ? (
                        <>
                            <ScoreBox
                                value={correctCount}
                                unit={` / ${DIET_QUIZ.length}`}
                                label="答对题数"
                                tone={
                                    correctCount === DIET_QUIZ.length
                                        ? "ok"
                                        : correctCount >= 2
                                          ? "warn"
                                          : "bad"
                                }
                            />
                            <Note tone={correctCount >= 2 ? "ok" : "warn"}>
                                {correctCount === DIET_QUIZ.length
                                    ? "全部答对。记住：辨证施食是前提，食疗不能替代规范治疗。"
                                    : "建议回到“辨证食养”再看一遍各体质的饮食方向与注意，然后重做。"}
                            </Note>
                            <div className="tcm-nur-btn-row">
                                <button
                                    type="button"
                                    className="iw-btn sm"
                                    onClick={() =>
                                        patch({
                                            checks: [],
                                            step: 0,
                                            done: 1,
                                        })
                                    }
                                >
                                    再练一次
                                </button>
                                <button
                                    type="button"
                                    className="iw-btn ghost sm"
                                    onClick={() => patch({ value: 0 })}
                                >
                                    回到四气五味
                                </button>
                            </div>
                        </>
                    ) : (
                        question && (
                            <>
                                <p className="tcm-nur-p">
                                    <b>{question.stem}</b>
                                </p>
                                <div className="tcm-nur-opts">
                                    {question.options.map((option) => {
                                        const on = picked === option.id;
                                        const cls = [
                                            "tcm-nur-opt",
                                            on ? "on" : "",
                                            picked !== null && option.ok
                                                ? "correct"
                                                : "",
                                            on && !option.ok ? "wrong" : "",
                                        ]
                                            .filter(Boolean)
                                            .join(" ");
                                        return (
                                            <button
                                                type="button"
                                                key={option.id}
                                                className={cls}
                                                disabled={picked !== null}
                                                onClick={() => {
                                                    if (picked !== null) return;
                                                    patch({
                                                        checks: writeAnswer(
                                                            answers,
                                                            quizStep,
                                                            option.id,
                                                        ),
                                                        done: 1,
                                                    });
                                                }}
                                            >
                                                <span className="tcm-nur-opt-mark">
                                                    {on
                                                        ? option.ok
                                                            ? "✓"
                                                            : "✕"
                                                        : "○"}
                                                </span>
                                                <span>{option.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                {pickedOption && (
                                    <>
                                        <Note
                                            tone={
                                                pickedOption.ok ? "ok" : "bad"
                                            }
                                        >
                                            <b>
                                                {pickedOption.ok
                                                    ? "✓ 回答正确。"
                                                    : "✕ 再想一下。"}
                                            </b>
                                            {pickedOption.feedback}
                                            {!pickedOption.ok &&
                                                correctOption && (
                                                    <>
                                                        {" "}
                                                        正确答案：
                                                        {correctOption.label}。
                                                    </>
                                                )}
                                        </Note>
                                        <div className="tcm-nur-btn-row">
                                            <button
                                                type="button"
                                                className="iw-btn sm"
                                                onClick={() =>
                                                    patch({
                                                        step: Math.min(
                                                            quizStep + 1,
                                                            DIET_QUIZ.length,
                                                        ),
                                                    })
                                                }
                                            >
                                                {quizStep >=
                                                DIET_QUIZ.length - 1
                                                    ? "查看结果 →"
                                                    : "下一题 →"}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </>
                        )
                    )}
                </div>
            )}
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 5. 中药服药与安全                                                            */
/* -------------------------------------------------------------------------- */

const SAFETY_CHECKS = [
    {
        id: "pot",
        label: "煎药器具选对",
        sub: "首选砂锅、陶瓷锅；不锈钢锅可用，忌铁锅、铝锅、铜锅。",
    },
    {
        id: "decoct",
        label: "特殊煎法按处方",
        sub: "先煎、后下、包煎、另煎、烊化、冲服不可省略；有毒药不自行缩短煎煮时间。",
    },
    {
        id: "timing",
        label: "服药时间与温度",
        sub: "一般温服；补益饭前、刺激胃肠饭后、安神睡前、攻下驱虫空腹，以医嘱为准。",
    },
    {
        id: "gap",
        label: "中西药间隔",
        sub: "中药与西药一般间隔约 1–2 小时，具体遵医嘱，不同时服用。",
    },
    {
        id: "group",
        label: "特殊人群先评估",
        sub: "孕哺期、儿童、老人、肝肾功能不全、过敏体质须由医师评估后使用。",
    },
    {
        id: "stop",
        label: "不自行停药或叠加",
        sub: "降压、降糖、抗凝等西药不自行停减；加中药、中成药或保健品前告知医生药师。",
    },
    {
        id: "watch",
        label: "观察不良反应",
        sub: "皮疹、恶心、腹泻、心悸、乏力、黄疸、尿色改变等；严重者立即就医。",
    },
];

type SafetyScenario = {
    id: string;
    title: string;
    brief: string;
    risk: string[];
    patient: string[];
    team: string[];
    redFlag: string;
};

const SAFETY_SCENARIOS: SafetyScenario[] = [
    {
        id: "warfarin",
        title: "华法林 + 自行服活血中药",
        brief: "患者长期服华法林抗凝，听人说“丹参、三七活血好”，自行买来服用。",
        risk: [
            "丹参、三七、当归、川芎等活血化瘀中药可能增强抗凝作用，增加出血风险。",
            "华法林治疗窗窄，合并用药或饮食变化都可能影响 INR。",
        ],
        patient: [
            "不要自行停用华法林，也不要自行加减量；任何中药、中成药、保健品先问医生或药师。",
            "如已服用，记录药名、剂量、时间，就诊时带上药盒或处方。",
            "留意牙龈出血、鼻出血、皮下瘀斑、黑便、血尿、月经量明显增多；出现头痛、呕血、意识改变立即急诊。",
        ],
        team: [
            "主动告知医生 / 药师正在服用的全部药物（含中药、保健品）及近期变化。",
            "按医嘱监测 INR，由医生决定是否调整华法林剂量。",
        ],
        redFlag: "严重或持续出血、黑便呕血、剧烈头痛、意识改变 → 立即急诊。",
    },
    {
        id: "pregnancy",
        title: "孕期自行服中药",
        brief: "孕妇听信偏方，自行服用“保胎 / 调理”中药，未告知医生。",
        risk: [
            "活血化瘀、破血、峻下、走窜及有毒中药孕期慎用或禁用，可能增加流产或胎儿风险。",
            "部分中成药含隐性成分或辅料，“纯天然”不等于孕期安全。",
        ],
        patient: [
            "孕期、备孕或哺乳期，不自行服用任何中药、中成药、偏方或保健品。",
            "就诊时第一时间告知医生已怀孕 / 可能怀孕、孕周及正在服用的所有药物。",
            "如已服用，保留处方、药盒或药渣，尽快咨询产科医生或药师，不要自行催吐。",
        ],
        team: [
            "由产科 / 中医师综合评估孕周、药物成分与剂量，决定观察或进一步处理。",
            "不自行停用医生开具的必要药物（如降压、抗癫痫、甲状腺药），先咨询医生。",
        ],
        redFlag: "腹痛、阴道流血、剧烈呕吐、头晕心悸等 → 尽快就医。",
    },
    {
        id: "ironpot",
        title: "用铁锅煎药",
        brief: "家属图方便，用铁锅给患者煎煮中药汤剂。",
        risk: [
            "铁、铝、铜等金属离子可能与中药中鞣质、有机酸等成分反应，影响药效或增加不良反应。",
            "铁锅局部高温易糊锅，也不易控制火候与加水量。",
        ],
        patient: [
            "煎药首选砂锅、陶瓷锅，不锈钢锅也可；不要用铁锅、铝锅、铜锅。",
            "按处方执行浸泡、火候和特殊煎法（先煎、后下、包煎、烊化等），不自行缩短有毒药煎煮时间。",
            "煎好的药液按医嘱保存，出现异味、霉变不要服用。",
        ],
        team: [
            "向患者 / 家属做煎药宣教，在出院指导中写明器具、火候、煎法与服药时间。",
            "如已用铁锅煎服，记录药物与症状，观察有无不适并咨询医生 / 药师。",
        ],
        redFlag:
            "出现恶心呕吐、腹痛腹泻、头晕心悸、皮疹等 → 停药并咨询医生 / 药师，严重者就医。",
    },
    {
        id: "selfstop",
        title: "症状好转就自行停西药",
        brief: "患者血压 / 血糖稳定后，认为“是药三分毒”，自行停用西药，改服中药和食疗。",
        risk: [
            "自行停用降压、降糖、抗凝、抗心律失常等药物可能导致指标反跳、病情加重或严重事件。",
            "中药和食疗不能替代规范药物治疗；是否减停须由医生根据病情决定。",
        ],
        patient: [
            "不要自行停用、减量或替换医生开具的药物。",
            "想调整方案，先与医生沟通；加用中药、中成药、保健品前也要告知医生和药师。",
            "继续监测血压 / 血糖等指标并记录，复诊时带给医生看。",
        ],
        team: [
            "评估停药原因（副作用、费用、认知误区），由医生决定是否调整方案。",
            "核对全部用药，评估中西药相互作用与依从性。",
        ],
        redFlag:
            "血压明显升高、胸痛胸闷、心悸、头晕、意识改变或血糖异常 → 立即就医。",
    },
];

export function HerbSafetyWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const checks = state.checks ?? [];
    const checkedCount = SAFETY_CHECKS.filter((item) =>
        checks.includes(item.id),
    ).length;
    const scenario =
        SAFETY_SCENARIOS.find((item) => item.id === state.option) ??
        SAFETY_SCENARIOS[0];

    const toggleCheck = (id: string) => {
        const next = checks.includes(id)
            ? checks.filter((item) => item !== id)
            : [...checks, id];
        patch({ checks: next, done: 1 });
    };

    return (
        <WidgetShell hint="核对安全清单，或点情境看风险与沟通要点">
            <Note tone="warn">
                <b>核心原则：</b>
                不要自行停用医生开具的药物；加用中药、中成药或保健品前，先咨询医生或药师。中药并非“天然无害”。
            </Note>

            <SectionTitle
                title="煎煮 · 服药 · 相互作用 · 特殊人群"
                sub="逐项点选核对"
            />
            <div className="tcm-nur-panel">
                <div className="tcm-nur-quiz-head">
                    <b className="tcm-nur-title">用药安全核对清单</b>
                    <span className="tcm-nur-sub">
                        已核对 {checkedCount} / {SAFETY_CHECKS.length}
                    </span>
                </div>
                <Checklist
                    items={SAFETY_CHECKS}
                    checks={checks}
                    onToggle={toggleCheck}
                    compact
                />
                {checkedCount === SAFETY_CHECKS.length && (
                    <Note tone="ok">
                        <b>✓ 核对完成：</b>
                        具体煎法、剂量与服药时间仍以处方和医嘱为准；有疑问及时咨询医生或药师。
                    </Note>
                )}
            </div>

            <SectionTitle
                title="常见风险情境"
                sub="点选情境，查看为什么有风险、该怎么说"
            />
            <div className="tcm-nur-scn-grid">
                {SAFETY_SCENARIOS.map((item) => {
                    const on = item.id === scenario.id;
                    return (
                        <button
                            type="button"
                            key={item.id}
                            className={`tcm-nur-scn ${on ? "on" : ""}`}
                            aria-pressed={on}
                            onClick={() => patch({ option: item.id, done: 1 })}
                        >
                            {item.title}
                        </button>
                    );
                })}
            </div>

            <div className="tcm-nur-panel">
                <div className="tcm-nur-title-row">
                    <span className="tcm-nur-title">{scenario.title}</span>
                    <span className="tcm-nur-sub">{scenario.brief}</span>
                </div>

                <div className="tcm-nur-block">
                    <span className="tcm-nur-block-title warn">
                        为什么有风险
                    </span>
                    <ul className="tcm-nur-list">
                        {scenario.risk.map((text) => (
                            <li key={text}>{text}</li>
                        ))}
                    </ul>
                </div>

                <div className="tcm-nur-two">
                    <div className="tcm-nur-block">
                        <span className="tcm-nur-block-title">
                            对患者 / 家属怎么说
                        </span>
                        <ul className="tcm-nur-list">
                            {scenario.patient.map((text) => (
                                <li key={text}>{text}</li>
                            ))}
                        </ul>
                    </div>
                    <div className="tcm-nur-block">
                        <span className="tcm-nur-block-title">
                            与医生 / 药师沟通
                        </span>
                        <ul className="tcm-nur-list">
                            {scenario.team.map((text) => (
                                <li key={text}>{text}</li>
                            ))}
                        </ul>
                    </div>
                </div>

                <Note tone="bad">
                    <b>需立即就医的信号：</b>
                    {scenario.redFlag}
                </Note>
            </div>

            <Note>
                <b>提醒：</b>
                以上为一般用药安全宣教，不替代医生 /
                药师的个体化用药指导。就诊时请携带完整用药清单（包括中药、中成药、保健品）；出现呼吸困难、喉头水肿、意识改变等严重反应立即就医。
            </Note>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 6. 常用穴位定位互动                                                          */
/* -------------------------------------------------------------------------- */

type Acupoint = {
    id: string;
    name: string;
    code: string;
    meridian: string;
    x: number;
    y: number;
    location: string;
    locateTip: string;
    uses: string[];
    caution: string;
};

const ACUPOINTS: Acupoint[] = [
    {
        id: "hegu",
        name: "合谷",
        code: "LI4",
        meridian: "手阳明大肠经",
        x: 99,
        y: 156,
        location: "手背，第1、2掌骨间，第2掌骨桡侧的中点处。",
        locateTip: "简易取穴：拇指、食指并拢，肌肉隆起最高处附近。",
        uses: [
            "头面部不适的辅助调理（传统有“面口合谷收”之说）。",
            "发热、咽痛等的辅助缓解（不能替代病因治疗）。",
        ],
        caution:
            "孕妇慎用 / 禁用强刺激；皮肤破损、感染处避开；按压以酸胀为度，不追求剧痛；不可自行针刺。",
    },
    {
        id: "neiguan",
        name: "内关",
        code: "PC6",
        meridian: "手厥阴心包经",
        x: 209,
        y: 131,
        location:
            "前臂前区，腕掌侧远端横纹上 2 寸，掌长肌腱与桡侧腕屈肌腱之间。",
        locateTip: "简易取穴：手掌向上，腕横纹上三横指，两条肌腱之间。",
        uses: [
            "心悸、胸闷、恶心呕吐、晕车等的辅助缓解。",
            "传统有“心胸内关谋”之说，常与合谷、足三里配合教学。",
        ],
        caution:
            "按压轻柔，避免用力过猛；胸痛、呼吸困难等急症应立即急救，不能只靠按压。",
    },
    {
        id: "zusanli",
        name: "足三里",
        code: "ST36",
        meridian: "足阳明胃经",
        x: 139,
        y: 188,
        location: "小腿外侧，犊鼻下 3 寸，胫骨前嵴外 1 横指（中指）。",
        locateTip: "简易取穴：屈膝，外膝眼（犊鼻）下四横指，胫骨前嵴外一横指。",
        uses: [
            "胃脘不适、腹胀、食欲不振等脾胃相关症状的辅助调理。",
            "传统保健常用穴，常与艾灸、按摩等教学配合。",
        ],
        caution:
            "局部皮肤破损、感染、下肢深静脉血栓 / 静脉炎、骨折急性期禁用；严重腹痛、呕血黑便应立即就医。",
    },
    {
        id: "sanyinjiao",
        name: "三阴交",
        code: "SP6",
        meridian: "足太阴脾经",
        x: 171,
        y: 205,
        location: "小腿内侧，内踝尖上 3 寸，胫骨内侧缘后际。",
        locateTip: "简易取穴：内踝尖上四横指，胫骨内侧缘后方。",
        uses: [
            "脾胃虚弱、失眠、月经不调等的辅助调理。",
            "传统为足太阴、少阴、厥阴三经交会穴。",
        ],
        caution:
            "孕妇禁用 / 慎用（传统列为孕期慎用穴位，可能刺激子宫收缩）；皮肤破损避开；不可自行针刺。",
    },
    {
        id: "taichong",
        name: "太冲",
        code: "LR3",
        meridian: "足厥阴肝经",
        x: 186,
        y: 238,
        location: "足背，第1、2跖骨间，跖骨结合部前方凹陷中。",
        locateTip: "简易取穴：足背第1、2跖骨间向后推，凹陷处。",
        uses: [
            "头痛眩晕、急躁易怒、胁胀等肝气不舒相关症状的辅助调理。",
            "与合谷合称“四关”，为传统常用配伍。",
        ],
        caution:
            "足部皮肤破损、感染避开；孕期慎用；情绪危机或严重头痛、肢体无力等应立即就医，不能只靠按压。",
    },
    {
        id: "fengchi",
        name: "风池",
        code: "GB20",
        meridian: "足少阳胆经",
        x: 177,
        y: 47,
        location: "项部，枕骨之下，胸锁乳突肌上端与斜方肌上端之间的凹陷处。",
        locateTip: "定位在项部两侧（后颈）；本图为正面示意，仅标出大致高度。",
        uses: [
            "头痛、头晕、颈项不适、鼻塞等的辅助缓解。",
            "常与颈部放松、情志调护配合教学。",
        ],
        caution:
            "颈后按压宜轻柔，避免过度用力或长时间按压；不得自行针刺；突发剧烈头痛、肢体无力、言语不清等立即急诊。",
    },
];

type PointQuizQuestion = {
    id: string;
    prompt: string;
    answer: string;
    explain: string;
};

const POINT_QUIZ: PointQuizQuestion[] = [
    {
        id: "pq-hegu",
        prompt: "手背虎口处，第1、2掌骨间，第2掌骨桡侧中点——点出这个穴位。",
        answer: "hegu",
        explain: "合谷属手阳明大肠经，传统有“面口合谷收”之说；孕妇慎用强刺激。",
    },
    {
        id: "pq-neiguan",
        prompt: "腕掌侧横纹上 2 寸，掌长肌腱与桡侧腕屈肌腱之间——点出这个穴位。",
        answer: "neiguan",
        explain: "内关属手厥阴心包经，常用于心悸、胸闷、恶心等辅助缓解。",
    },
    {
        id: "pq-zusanli",
        prompt: "犊鼻下 3 寸，胫骨前嵴外 1 横指——点出这个穴位。",
        answer: "zusanli",
        explain: "足三里属足阳明胃经，是脾胃调理与传统保健常用穴。",
    },
    {
        id: "pq-sanyinjiao",
        prompt: "内踝尖上 3 寸，胫骨内侧缘后际——点出这个穴位。",
        answer: "sanyinjiao",
        explain: "三阴交属足太阴脾经，为肝脾肾三经交会穴；孕妇禁用 / 慎用。",
    },
];

export function AcupointWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const mode = state.value === 1 ? 1 : 0;
    const currentPoint =
        ACUPOINTS.find((item) => item.id === state.option) ?? ACUPOINTS[0];
    const answers = state.checks ?? [];
    const quizStep = Math.min(Math.max(state.step ?? 0, 0), POINT_QUIZ.length);
    const quizDone = quizStep >= POINT_QUIZ.length;
    const question = quizDone ? null : POINT_QUIZ[quizStep];
    const pickedId = question ? readAnswer(answers, quizStep) : null;
    const pickedPoint = pickedId
        ? (ACUPOINTS.find((item) => item.id === pickedId) ?? null)
        : null;
    const answered = pickedId !== null;
    const correct = question ? pickedId === question.answer : false;
    const correctPoint = question
        ? (ACUPOINTS.find((item) => item.id === question.answer) ??
          ACUPOINTS[0])
        : null;
    const correctCount = POINT_QUIZ.reduce((total, item, index) => {
        return total + (readAnswer(answers, index) === item.answer ? 1 : 0);
    }, 0);

    const handlePoint = (id: string) => {
        if (mode === 0) {
            patch({ option: id, done: 1 });
            return;
        }
        if (!question || pickedId !== null) return;
        patch({
            checks: writeAnswer(answers, quizStep, id),
            done: 1,
        });
    };

    const diagram = (
        <svg
            viewBox="0 0 320 264"
            className="tcm-nur-svg"
            role="img"
            aria-label="常用穴位定位示意模型"
        >
            <rect
                x="154"
                y="39"
                width="12"
                height="14"
                rx="4"
                className="tcm-nur-body-outline"
            />
            <circle cx="160" cy="28" r="15" className="tcm-nur-body-outline" />
            <path
                d="M134 54 Q160 45 186 54 L194 118 Q160 132 126 118 Z"
                className="tcm-nur-body-outline"
            />
            <path d="M136 60 Q112 94 108 158" className="tcm-nur-limb" />
            <path d="M184 60 Q208 94 212 158" className="tcm-nur-limb" />
            <circle cx="108" cy="164" r="8" className="tcm-nur-hand" />
            <circle cx="212" cy="164" r="8" className="tcm-nur-hand" />
            <path d="M146 126 Q142 176 140 236" className="tcm-nur-limb" />
            <path d="M174 126 Q178 176 180 236" className="tcm-nur-limb" />
            <ellipse
                cx="136"
                cy="241"
                rx="11"
                ry="5"
                className="tcm-nur-hand"
            />
            <ellipse
                cx="184"
                cy="241"
                rx="11"
                ry="5"
                className="tcm-nur-hand"
            />
            <path d="M190 46 L198 42" className="tcm-nur-annot-line" />
            <text x="201" y="40" className="tcm-nur-annot">
                后颈（枕骨下）
            </text>

            {ACUPOINTS.map((point, index) => {
                const letter = String.fromCharCode(65 + index);
                const inQuiz = mode === 1;
                let on = false;
                let wrong = false;
                if (!inQuiz) {
                    on = point.id === currentPoint.id;
                } else if (question && answered) {
                    on = point.id === question.answer;
                    wrong =
                        !correct && pickedId !== null && point.id === pickedId;
                }
                return (
                    <DiagramNode
                        key={point.id}
                        x={point.x}
                        y={point.y}
                        label={inQuiz ? letter : point.name}
                        ariaLabel={inQuiz ? `选项 ${letter}` : point.name}
                        on={on}
                        wrong={wrong}
                        r={15}
                        wide={!inQuiz && point.name.length >= 3}
                        onPick={() => handlePoint(point.id)}
                    />
                );
            })}

            <text x="160" y="258" className="tcm-nur-caption">
                {mode === 1
                    ? "点选示意图上的 A–F 标记"
                    : "示意图 · 非解剖比例；穴位多为双侧取穴"}
            </text>
        </svg>
    );

    return (
        <WidgetShell hint="点穴位看定位与注意，或切换“找位置小测”练一练">
            <ModeTabs
                tabs={["认识穴位", "找位置小测"]}
                value={mode}
                onPick={(index) => patch({ value: index })}
                label="穴位学习模式"
            />

            {mode === 0 && (
                <>
                    {diagram}
                    <ChipRow
                        options={ACUPOINTS.map((point) => ({
                            id: point.id,
                            label: point.name,
                            sub: point.code,
                        }))}
                        value={currentPoint.id}
                        onPick={(id) => patch({ option: id, done: 1 })}
                    />
                    <div className="tcm-nur-panel">
                        <div className="tcm-nur-title-row">
                            <span className="tcm-nur-title">
                                {currentPoint.name}
                            </span>
                            <span className="tcm-nur-tag">
                                {currentPoint.code}
                            </span>
                            <span className="tcm-nur-sub">
                                归经：{currentPoint.meridian}
                            </span>
                        </div>
                        <div className="tcm-nur-grid one">
                            <div className="tcm-nur-kv">
                                <span>定位</span>
                                <b>{currentPoint.location}</b>
                            </div>
                            <div className="tcm-nur-kv">
                                <span>找穴提示</span>
                                <b>{currentPoint.locateTip}</b>
                            </div>
                        </div>
                        <div className="tcm-nur-block">
                            <span className="tcm-nur-block-title">
                                常见应用（辅助调理）
                            </span>
                            <ul className="tcm-nur-list">
                                {currentPoint.uses.map((text) => (
                                    <li key={text}>{text}</li>
                                ))}
                            </ul>
                        </div>
                        <Note tone="warn">
                            <b>注意：</b>
                            {currentPoint.caution}
                        </Note>
                    </div>
                </>
            )}

            {mode === 1 && quizDone && (
                <div className="tcm-nur-panel">
                    <div className="tcm-nur-quiz-head">
                        <b className="tcm-nur-title">找位置小测结果</b>
                        <span className="tcm-nur-sub">
                            共 {POINT_QUIZ.length} 题
                        </span>
                    </div>
                    <ScoreBox
                        value={correctCount}
                        unit={` / ${POINT_QUIZ.length}`}
                        label="答对题数"
                        tone={
                            correctCount === POINT_QUIZ.length
                                ? "ok"
                                : correctCount >= 2
                                  ? "warn"
                                  : "bad"
                        }
                    />
                    <Note tone={correctCount >= 3 ? "ok" : "warn"}>
                        {correctCount >= 3
                            ? "定位描述掌握得不错。实际取穴仍需结合骨度分寸与专业示范。"
                            : "建议回到“认识穴位”逐个查看定位描述，再用小测巩固。"}
                    </Note>
                    <div className="tcm-nur-btn-row">
                        <button
                            type="button"
                            className="iw-btn sm"
                            onClick={() =>
                                patch({
                                    checks: [],
                                    step: 0,
                                    done: 1,
                                })
                            }
                        >
                            再测一次
                        </button>
                        <button
                            type="button"
                            className="iw-btn ghost sm"
                            onClick={() => patch({ value: 0 })}
                        >
                            回到认识穴位
                        </button>
                    </div>
                </div>
            )}

            {mode === 1 && !quizDone && question && (
                <>
                    <div className="tcm-nur-panel">
                        <div className="tcm-nur-quiz-head">
                            <b className="tcm-nur-title">找位置小测</b>
                            <span className="tcm-nur-sub">
                                第 {quizStep + 1} / {POINT_QUIZ.length} 题
                            </span>
                        </div>
                        <p className="tcm-nur-p">
                            <b>{question.prompt}</b>
                        </p>
                        <p className="tcm-nur-hintline">
                            在下方示意图上点选对应穴位（A–F）。
                        </p>
                    </div>

                    {diagram}

                    {answered && pickedPoint && correctPoint && (
                        <Note tone={correct ? "ok" : "bad"}>
                            {correct ? (
                                <>
                                    <b>答对了：</b>
                                    {pickedPoint.name}。{question.explain}
                                </>
                            ) : (
                                <>
                                    <b>再记一下：</b>
                                    你点的是 {pickedPoint.name}
                                    ；正确答案是 {correctPoint.name}。
                                    {question.explain}
                                </>
                            )}
                        </Note>
                    )}

                    <div className="tcm-nur-btn-row">
                        {answered && (
                            <button
                                type="button"
                                className="iw-btn sm"
                                onClick={() =>
                                    patch({
                                        step: Math.min(
                                            quizStep + 1,
                                            POINT_QUIZ.length,
                                        ),
                                    })
                                }
                            >
                                {quizStep >= POINT_QUIZ.length - 1
                                    ? "查看结果 →"
                                    : "下一题 →"}
                            </button>
                        )}
                    </div>
                </>
            )}

            <Note tone="warn">
                <b>安全说明：</b>
                本图为示意模型，非解剖比例；穴位定位以专业教材与骨度分寸为准。针刺属侵入性医疗操作，必须由具备资质的专业人员实施；穴位按压应避开破损皮肤、感染、骨折及血栓部位，孕妇腰腹及合谷、三阴交等穴位慎用
                / 禁用，出现疼痛、头晕、心慌等立即停止并报告。
            </Note>
        </WidgetShell>
    );
}
