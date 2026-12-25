import type { Card } from "../../../types";
import { Checklist, ChipRow, Note, StepList, WidgetShell } from "../kit";
import { useWidgetState } from "../useWidget";
import "./techniques.css";

/* -------------------------------------------------------------------------- */
/* 共用小部件                                                                  */
/* -------------------------------------------------------------------------- */

function ProgressLine({
    label,
    value,
    max,
}: {
    label: string;
    value: number;
    max: number;
}) {
    const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
    return (
        <div className="iw-progress-line">
            <span>{label}</span>
            <div className="iw-bar">
                <i style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/* 1. 艾灸操作原理与安全示意                                                    */
/* -------------------------------------------------------------------------- */

const MOX_MODES = [
    { id: "gentle", label: "温和灸", sub: "固定悬起 · 温热连续" },
    { id: "peck", label: "雀啄灸", sub: "上下移动 · 如鸟啄食" },
    { id: "circling", label: "回旋灸", sub: "左右回旋 · 热力均匀" },
] as const;

type MoxMode = (typeof MOX_MODES)[number]["id"];

const MOX_GUIDE: Record<
    MoxMode,
    { title: string; desc: string; safety: string }
> = {
    gentle: {
        title: "温和灸",
        desc: "艾条点燃后悬于穴位上方，保持约 2–3 cm，固定不移，使局部温热舒适。",
        safety: "以温热不灼痛为度；感觉减退者须由他人操作并密切观察皮肤。",
    },
    peck: {
        title: "雀啄灸",
        desc: "艾条与皮肤距离不固定，像鸟啄食一样上下移动，热力有节奏地刺激穴位。",
        safety: "上下移动要稳，不接触皮肤；移动前先抬高，防落灰、防烫伤。",
    },
    circling: {
        title: "回旋灸",
        desc: "艾条在穴位上方左右或环形回旋移动，温热面积较大、热力较均匀。",
        safety: "回旋幅度适中，不越过治疗区；随时询问热感，避免固定一点过久。",
    },
};

const MOX_CHECKS = [
    {
        id: "skin",
        label: "评估皮肤与感觉",
        sub: "查看皮肤是否完整、有无感觉减退或障碍（糖尿病、昏迷、老人等）；必要时由他人操作。",
    },
    {
        id: "distance",
        label: "距离约 2–3 cm",
        sub: "以患者温热不灼痛为度，随时询问并观察皮肤颜色，不追求越热越好。",
    },
    {
        id: "ash",
        label: "及时弹灰",
        sub: "艾灰弹入金属容器，艾条固定稳妥，远离易燃物并备好灭火措施，操作者不离开。",
    },
    {
        id: "observe",
        label: "灸后观察皮肤",
        sub: "局部微红、温热属正常；出现灼痛、水疱、破皮立即停灸并报告医生。",
    },
    {
        id: "burn",
        label: "防烫伤、防火灾",
        sub: "治疗巾保护周围皮肤，注意通风排烟；感觉障碍者加强看护，禁止自行施灸。",
    },
] as const;

const MOX_EMERGENCY = [
    {
        id: 0,
        label: "烫伤",
        steps: [
            "立即停止艾灸、移开艾条，保持现场安静并安抚患者。",
            "评估烫伤部位、面积、水疱及疼痛；勿涂有色药膏，勿自行挑破水疱。",
            "小面积烫伤可用清洁流动冷水冲洗或冷敷（避免直接冰敷），按本院烫伤处理规范处理并报告医生。",
            "记录烫伤经过、范围与处理，做好交接班，观察有无感染迹象。",
        ],
    },
    {
        id: 1,
        label: "晕灸",
        steps: [
            "立即停灸，协助患者平卧（必要时头低足高位），松解衣领，保持空气流通并注意保暖。",
            "评估意识、面色、出汗、脉搏与血压；清醒且无吞咽障碍者可少量饮温糖水。",
            "症状不缓解、意识障碍或生命体征异常时，立即报告医生并按急救流程处理。",
            "记录晕灸经过与生命体征变化，查找诱因（空腹、疲劳、紧张、体位等）并做好宣教。",
        ],
    },
] as const;

export function MoxibustionWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const mode =
        MOX_MODES.find((item) => item.id === state.option)?.id ?? "gentle";
    const checks = state.checks ?? [];
    const checkedCount = MOX_CHECKS.filter((item) =>
        checks.includes(item.id),
    ).length;
    const emergencyIndex = state.value === 1 ? 1 : 0;
    const emergency = MOX_EMERGENCY[emergencyIndex];
    const guide = MOX_GUIDE[mode];

    const toggle = (id: string) => {
        const next = checks.includes(id)
            ? checks.filter((key) => key !== id)
            : [...checks, id];
        patch({
            checks: next,
            done: MOX_CHECKS.every((item) => next.includes(item.id))
                ? 1
                : (state.done ?? undefined),
        });
    };

    return (
        <WidgetShell hint="切换灸法看动作，再逐项完成安全核对">
            <div className="tcm-tech-stage">
                <svg
                    className="tcm-tech-svg tcm-tech-mox-svg"
                    viewBox="0 0 340 210"
                    role="img"
                    aria-label="艾灸剖面示意：艾条悬于皮肤上方约二至三厘米，热力温和作用于皮肤"
                >
                    <path
                        className="tcm-tech-skin"
                        d="M14 156 Q170 146 326 156 L326 206 L14 206 Z"
                    />
                    <path
                        className="tcm-tech-skin-layer"
                        d="M14 172 Q170 162 326 172 L326 186 Q170 176 14 186 Z"
                    />
                    <path
                        className="tcm-tech-skin-deep"
                        d="M14 190 Q170 180 326 190 L326 206 L14 206 Z"
                    />
                    <path
                        className="tcm-tech-skin-line"
                        d="M14 156 Q170 146 326 156"
                    />
                    <ellipse
                        className="tcm-tech-flush"
                        cx="170"
                        cy="159"
                        rx="46"
                        ry="10"
                    />

                    <g className={`tcm-tech-mox-stick tcm-tech-mox-${mode}`}>
                        <g className="tcm-tech-heat">
                            <path
                                className="tcm-tech-heat-line h1"
                                d="M156 126 q-6 6 0 12 q6 6 0 12"
                            />
                            <path
                                className="tcm-tech-heat-line h2"
                                d="M170 124 q6 6 0 12 q-6 6 0 12"
                            />
                            <path
                                className="tcm-tech-heat-line h3"
                                d="M184 126 q-6 6 0 12 q6 6 0 12"
                            />
                        </g>
                        <rect
                            className="tcm-tech-stick"
                            x="156"
                            y="34"
                            width="28"
                            height="82"
                            rx="7"
                        />
                        <rect
                            className="tcm-tech-stick-paper"
                            x="160"
                            y="46"
                            width="20"
                            height="54"
                            rx="4"
                        />
                        <path
                            className="tcm-tech-stick-fiber"
                            d="M163 56 V94 M169 52 V100 M175 56 V94"
                        />
                        <path
                            className="tcm-tech-ash"
                            d="M156 106 Q170 114 184 106 L184 113 Q170 121 156 113 Z"
                        />
                        <ellipse
                            className="tcm-tech-ember"
                            cx="170"
                            cy="116"
                            rx="14"
                            ry="5"
                        />
                        <ellipse
                            className="tcm-tech-ember-core"
                            cx="170"
                            cy="116"
                            rx="7"
                            ry="2.4"
                        />
                        <path
                            className="tcm-tech-smoke s1"
                            d="M176 38 Q186 26 180 14 Q176 6 182 0"
                        />
                        <path
                            className="tcm-tech-smoke s2"
                            d="M162 34 Q154 24 160 14 Q164 8 158 2"
                        />
                    </g>

                    <g className="tcm-tech-dim">
                        <path
                            className="tcm-tech-dim-line"
                            d="M230 114 V156 M222 118 H238 M222 152 H238"
                        />
                    </g>
                    <text x="244" y="131" className="tcm-tech-label-strong">
                        约 2–3 cm
                    </text>
                    <text x="244" y="145" className="tcm-tech-label">
                        温热不灼痛
                    </text>
                    <text
                        x="170"
                        y="22"
                        textAnchor="middle"
                        className="tcm-tech-label-strong"
                    >
                        艾条
                    </text>
                    <text x="24" y="176" className="tcm-tech-label-halo">
                        皮肤
                    </text>
                    <text x="24" y="198" className="tcm-tech-label-halo">
                        皮下组织
                    </text>
                    <text
                        x="170"
                        y="184"
                        textAnchor="middle"
                        className="tcm-tech-label-halo"
                    >
                        温热 · 微红
                    </text>
                </svg>
            </div>

            <ChipRow
                options={MOX_MODES.map((item) => ({
                    id: item.id,
                    label: item.label,
                    sub: item.sub,
                }))}
                value={mode}
                onPick={(id) => patch({ option: id })}
            />

            <div className="tcm-tech-explain">
                <b>{guide.title}</b>
                <p>{guide.desc}</p>
                <small>{guide.safety}</small>
            </div>

            <ProgressLine
                label={`安全核对 ${checkedCount}/${MOX_CHECKS.length}`}
                value={checkedCount}
                max={MOX_CHECKS.length}
            />
            <Checklist
                items={MOX_CHECKS.map((item) => ({
                    id: item.id,
                    label: item.label,
                    sub: item.sub,
                }))}
                checks={checks}
                onToggle={toggle}
            />

            <Note tone={checkedCount === MOX_CHECKS.length ? "ok" : "warn"}>
                {checkedCount === MOX_CHECKS.length
                    ? "✓ 安全核对完成：先评估、保距离、勤弹灰、灸后看皮肤，全程有人看护。"
                    : `已核对 ${checkedCount}/${MOX_CHECKS.length} 项：艾灸全程须有人看护，感觉障碍者重点防烫伤。`}
            </Note>

            <div className="tcm-tech-emergency">
                <div className="tcm-tech-emergency-head">
                    <b>异常处置</b>
                    <div
                        className="tcm-tech-tabs"
                        role="tablist"
                        aria-label="艾灸异常处置类型"
                    >
                        {MOX_EMERGENCY.map((item) => (
                            <button
                                type="button"
                                role="tab"
                                key={item.id}
                                aria-selected={emergencyIndex === item.id}
                                className={
                                    emergencyIndex === item.id ? "on" : ""
                                }
                                onClick={() => patch({ value: item.id })}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
                <ol className="tcm-tech-emergency-steps">
                    {emergency.steps.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
                <small>
                    出现异常立即停止操作、评估并报告医生；临床操作须由培训合格人员按医院规范执行。
                </small>
            </div>

            <p className="tcm-tech-disclaimer">
                本演示仅作教学示意，不替代规范操作；艾灸须在医嘱和培训合格人员看护下进行，不自行施灸。
            </p>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 2. 拔罐负压原理剖面示意                                                      */
/* -------------------------------------------------------------------------- */

const CUP_MODES = [
    { id: "hold", label: "留罐", sub: "吸拔后留置" },
    { id: "walk", label: "走罐", sub: "润滑后单向推移" },
    { id: "flash", label: "闪罐", sub: "反复吸拔—起罐" },
] as const;

type CupMode = (typeof CUP_MODES)[number]["id"];

const CUP_GUIDE: Record<
    CupMode,
    { title: string; desc: string; points: string[] }
> = {
    hold: {
        title: "留罐（坐罐）",
        desc: "借助燃火或抽气排出罐内空气形成负压，罐具吸附于皮肤并留置一段时间。",
        points: [
            "一般留罐 10–15 分钟，儿童、老人、体弱者酌减，具体按操作规范与医嘱。",
            "起罐时一手按压罐口旁皮肤、一手轻提罐体，不可硬拉；皮肤潮红或出现水疱即停。",
        ],
    },
    walk: {
        title: "走罐（推罐）",
        desc: "先在治疗部位涂润滑介质，吸拔后沿肌肉或经络方向单向缓慢推移。",
        points: [
            "适合肩背、腰臀等面积较大、肌肉丰厚处；骨突、破损、心前区不宜。",
            "推移时保持罐口密闭、力度均匀，皮肤潮红即止，不来回乱推。",
        ],
    },
    flash: {
        title: "闪罐",
        desc: "罐具反复快速吸拔—起罐，至局部皮肤潮红为度。",
        points: [
            "动作稳、快，罐口不磕碰皮肤；避免在同一处停留过久造成瘀斑或烫伤。",
            "适用于肌肉酸痛、康复辅助等；操作中随时询问患者感觉。",
        ],
    },
};

type CupCase = {
    id: string;
    text: string;
    safe: boolean;
    explain: string;
};

const CUP_CASES: CupCase[] = [
    {
        id: "ok-shoulder",
        text: "肩背酸痛，局部皮肤完整、无出血倾向，按医嘱留罐。",
        safe: true,
        explain:
            "皮肤完整、无禁忌，按规范与医嘱可操作；仍需控制时间与负压并观察皮肤反应。",
    },
    {
        id: "bad-eczema",
        text: "腰部湿疹伴少量渗液，仍想在皮损处拔罐。",
        safe: false,
        explain:
            "皮肤破损、湿疹、感染或渗液处禁用，拔罐会加重皮肤损伤并增加感染风险。",
    },
    {
        id: "bad-bleeding",
        text: "血小板明显减少、正在服用抗凝药，仍要求背部拔罐。",
        safe: false,
        explain:
            "出血倾向、凝血障碍或抗凝治疗期间拔罐易出血、形成瘀斑，属禁忌或慎用，应先报告医生。",
    },
    {
        id: "bad-time",
        text: "为追求「出痧多」，把留罐时间延长到 30 分钟。",
        safe: false,
        explain:
            "留罐并非越久越好，时间过长易起水疱、瘀斑甚至烫伤；按规范一般 10–15 分钟。",
    },
    {
        id: "bad-pregnant",
        text: "孕妇腰骶部酸痛，直接在其腰骶部拔罐。",
        safe: false,
        explain: "孕妇腹部、腰骶部禁用拔罐；操作前应评估妊娠情况并遵医嘱。",
    },
    {
        id: "ok-faint",
        text: "拔罐中患者面色苍白、出冷汗：立即起罐，协助平卧、保暖，评估生命体征并报告医生。",
        safe: true,
        explain:
            "符合晕罐处置：停止操作、平卧保暖、评估并报告；不缓解时按急救流程处理。",
    },
];

function cupAnswer(checks: string[], id: string): boolean | null {
    const prefix = `q-${id}:`;
    const entry = checks.find((key) => key.startsWith(prefix));
    if (!entry) return null;
    return entry.slice(prefix.length) === "safe";
}

export function CuppingWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const mode =
        CUP_MODES.find((item) => item.id === state.option)?.id ?? "hold";
    const checks = state.checks ?? [];
    const guide = CUP_GUIDE[mode];
    const correctCount = CUP_CASES.filter(
        (item) => cupAnswer(checks, item.id) === item.safe,
    ).length;
    const allCorrect = correctCount === CUP_CASES.length;

    const pickCase = (item: CupCase, choice: boolean) => {
        const prefix = `q-${item.id}:`;
        const next = [
            ...checks.filter((key) => !key.startsWith(prefix)),
            `${prefix}${choice ? "safe" : "unsafe"}`,
        ];
        const nextCorrect = CUP_CASES.filter(
            (entry) => cupAnswer(next, entry.id) === entry.safe,
        ).length;
        patch({
            checks: next,
            done:
                nextCorrect === CUP_CASES.length
                    ? 1
                    : (state.done ?? undefined),
        });
    };

    return (
        <WidgetShell hint="切换罐法看负压原理，再做情境判断">
            <div className="tcm-tech-stage">
                <svg
                    className={`tcm-tech-svg tcm-tech-cup-svg is-${mode}`}
                    viewBox="0 0 340 210"
                    role="img"
                    aria-label="拔罐负压原理剖面示意：罐内空气受热排出形成负压，皮肤被吸起进入罐内"
                >
                    <path
                        className="tcm-tech-skin"
                        d="M14 154 Q170 146 326 154 L326 206 L14 206 Z"
                    />
                    <path
                        className="tcm-tech-skin-layer"
                        d="M14 170 Q170 162 326 170 L326 186 Q170 178 14 186 Z"
                    />
                    <path
                        className="tcm-tech-skin-deep"
                        d="M14 190 Q170 182 326 190 L326 206 L14 206 Z"
                    />
                    <path
                        className="tcm-tech-skin-line"
                        d="M14 154 Q170 146 326 154"
                    />

                    <g className="tcm-tech-bulge-wrap">
                        <path
                            className="tcm-tech-bulge"
                            d="M122 152 C124 138 140 128 154 124 C164 121 176 121 186 124 C200 128 216 138 218 152 Z"
                        />
                        <path
                            className="tcm-tech-bulge-edge"
                            d="M122 152 C124 138 140 128 154 124 C164 121 176 121 186 124 C200 128 216 138 218 152"
                        />
                        <ellipse
                            className="tcm-tech-bulge-flush"
                            cx="170"
                            cy="140"
                            rx="28"
                            ry="8"
                        />
                    </g>

                    <g className="tcm-tech-air">
                        <path
                            className="tcm-tech-air-line"
                            d="M132 124 C110 114 96 100 92 84"
                        />
                        <path
                            className="tcm-tech-air-head"
                            d="M86 92 L92 82 L100 90"
                        />
                        <path
                            className="tcm-tech-air-line"
                            d="M208 124 C230 114 244 100 248 84"
                        />
                        <path
                            className="tcm-tech-air-head"
                            d="M240 90 L248 82 L256 92"
                        />
                        <text
                            x="70"
                            y="52"
                            textAnchor="middle"
                            className="tcm-tech-label-warm"
                        >
                            空气受热排出
                        </text>
                        <text
                            x="270"
                            y="52"
                            textAnchor="middle"
                            className="tcm-tech-label-strong"
                        >
                            负压吸附
                        </text>
                    </g>

                    <g className="tcm-tech-cup-group">
                        <g className="tcm-tech-flame">
                            <path
                                className="tcm-tech-flame-outer"
                                d="M170 96 C182 112 180 132 170 141 C160 132 158 112 170 96 Z"
                            />
                            <path
                                className="tcm-tech-flame-inner"
                                d="M170 112 C176 121 175 132 170 137 C165 132 164 121 170 112 Z"
                            />
                        </g>
                        <path
                            className="tcm-tech-cup-body"
                            d="M120 152 C118 100 136 54 170 46 C204 54 222 100 220 152 Z"
                        />
                        <path
                            className="tcm-tech-cup-shine"
                            d="M138 118 C138 92 148 70 162 60"
                        />
                        <path className="tcm-tech-cup-rim" d="M114 152 H226" />
                        <path
                            className="tcm-tech-cup-rim-glow"
                            d="M126 156 H214"
                        />
                    </g>

                    <g className="tcm-tech-walk-hint">
                        <path
                            className="tcm-tech-walk-arrow"
                            d="M110 176 H230 M118 170 L108 176 L118 182 M222 170 L232 176 L222 182"
                        />
                        <text
                            x="170"
                            y="198"
                            textAnchor="middle"
                            className="tcm-tech-label-halo"
                        >
                            涂润滑介质 · 单向缓慢推移
                        </text>
                    </g>

                    <text
                        x="170"
                        y="184"
                        textAnchor="middle"
                        className="tcm-tech-label-halo"
                    >
                        皮肤被吸起、局部充血
                    </text>
                </svg>
            </div>

            <ChipRow
                options={CUP_MODES.map((item) => ({
                    id: item.id,
                    label: item.label,
                    sub: item.sub,
                }))}
                value={mode}
                onPick={(id) =>
                    patch({ option: id, done: state.done ?? undefined })
                }
            />

            <div className="tcm-tech-explain">
                <b>{guide.title}</b>
                <p>{guide.desc}</p>
                <ul className="tcm-tech-list compact">
                    {guide.points.map((point) => (
                        <li key={point}>{point}</li>
                    ))}
                </ul>
            </div>

            <div className="tcm-tech-safety-box">
                <div className="tcm-tech-box-h">安全要点</div>
                <ul className="tcm-tech-list">
                    <li>
                        皮肤破损、溃疡、感染、湿疹或不明包块处禁用；避开骨突、心前区及大血管处。
                    </li>
                    <li>
                        出血倾向、凝血障碍或正在抗凝治疗者禁用或慎用；极度虚弱、高热、抽搐、孕妇腰腹部及腰骶部禁用。
                    </li>
                    <li>
                        留罐时间按规范一般 10–15
                        分钟，负压适中，不追求越久越紫；起罐时不可硬拉。
                    </li>
                    <li>
                        出现小水疱：保持清洁、勿挑破，报告医生并按规范处理；大水疱由医护人员按无菌原则处理。
                    </li>
                    <li>
                        出现面色苍白、出冷汗、头晕等晕罐表现：立即起罐，平卧保暖，评估生命体征并报告医生。
                    </li>
                </ul>
            </div>

            <div className="tcm-tech-sub-h">
                情境判断：可以操作，还是不宜操作？
            </div>
            <ProgressLine
                label={`判断正确 ${correctCount}/${CUP_CASES.length}`}
                value={correctCount}
                max={CUP_CASES.length}
            />
            <div className="tcm-tech-quiz-grid">
                {CUP_CASES.map((item) => {
                    const picked = cupAnswer(checks, item.id);
                    const answered = picked !== null;
                    const isRight = answered && picked === item.safe;
                    return (
                        <div
                            key={item.id}
                            className={`tcm-tech-quiz-card ${
                                answered ? (isRight ? "ok" : "bad") : ""
                            }`}
                        >
                            <p>{item.text}</p>
                            <div className="tcm-tech-quiz-btns">
                                <button
                                    type="button"
                                    className={`tcm-tech-quiz-btn ${
                                        picked === true ? "on" : ""
                                    }`}
                                    onClick={() => pickCase(item, true)}
                                    aria-pressed={picked === true}
                                >
                                    可操作
                                </button>
                                <button
                                    type="button"
                                    className={`tcm-tech-quiz-btn ${
                                        picked === false ? "on" : ""
                                    }`}
                                    onClick={() => pickCase(item, false)}
                                    aria-pressed={picked === false}
                                >
                                    不宜操作
                                </button>
                            </div>
                            {answered && (
                                <div
                                    className={`tcm-tech-quiz-fb ${
                                        isRight ? "ok" : "bad"
                                    }`}
                                >
                                    <b>{isRight ? "✓ 判断正确" : "✗ 再想想"}</b>
                                    <span>{item.explain}</span>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <Note tone={allCorrect ? "ok" : "warn"}>
                {allCorrect
                    ? "✓ 全部判断正确：先评估皮肤、出血风险与妊娠情况，再规范控制时间与负压。"
                    : "逐题选择「可操作」或「不宜操作」；答错可以重选，以真正理解禁忌为度。"}
            </Note>

            <p className="tcm-tech-disclaimer">
                本演示仅作教学示意，不替代规范操作；拔罐、走罐、闪罐须由培训合格人员按医院规范执行，不自行操作。
            </p>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 3. 刮痧方向与操作示意                                                        */
/* -------------------------------------------------------------------------- */

const SCRAPE_MODES = [
    { id: "correct", label: "正确示范", sub: "单向 · 均匀 · 润滑" },
    { id: "forth", label: "来回乱刮", sub: "方向反复" },
    { id: "dry", label: "无润滑", sub: "干刮易伤皮肤" },
    { id: "force", label: "用力过猛", sub: "易破损、瘀斑" },
] as const;

type ScrapeMode = (typeof SCRAPE_MODES)[number]["id"];

const SCRAPE_GUIDE: Record<
    ScrapeMode,
    { title: string; desc: string; feedback: string; tone: "ok" | "bad" }
> = {
    correct: {
        title: "正确示范",
        desc: "涂适量刮痧介质后，刮痧板与皮肤呈约 45° 角，沿肌肉或经络走向由上向下、由内向外单向、均匀刮拭。",
        feedback:
            "✓ 方向一致、单向往返、压力均匀；皮肤出现散在痧点或潮红即止，不追求越紫越好。",
        tone: "ok",
    },
    forth: {
        title: "常见错误：来回乱刮",
        desc: "刮痧板在同一部位来回往返、方向反复。",
        feedback:
            "✗ 来回乱刮使皮肤反复受摩擦，容易破损、疼痛且出痧不均；应单向刮拭，每板结束后离开皮肤再回起点。",
        tone: "bad",
    },
    dry: {
        title: "常见错误：无润滑",
        desc: "未涂刮痧油等润滑介质，直接在干燥皮肤上刮拭。",
        feedback:
            "✗ 干刮摩擦大，易刮伤表皮、起屑、疼痛；操作前应涂适量润滑介质，并询问过敏史。",
        tone: "bad",
    },
    force: {
        title: "常见错误：用力过猛",
        desc: "下压过猛、用力过大，片面追求明显痧斑。",
        feedback:
            "✗ 力度以患者能耐受的酸胀或温热为度，不是越痛越有效；用力过猛可致皮肤破损、瘀斑甚至晕刮。",
        tone: "bad",
    },
};

const SCRAPE_SHA = [
    { x: 198, y: 86, r: 2.4 },
    { x: 203, y: 96, r: 2.8 },
    { x: 199, y: 106, r: 2.2 },
    { x: 208, y: 116, r: 3 },
    { x: 203, y: 126, r: 2.5 },
    { x: 211, y: 136, r: 3.1 },
    { x: 206, y: 146, r: 2.6 },
    { x: 213, y: 156, r: 2.9 },
    { x: 207, y: 166, r: 2.3 },
    { x: 212, y: 176, r: 2.8 },
];

export function ScrapingWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const mode =
        SCRAPE_MODES.find((item) => item.id === state.option)?.id ?? "correct";
    const checks = state.checks ?? [];
    const guide = SCRAPE_GUIDE[mode];
    const visited = SCRAPE_MODES.filter((item) =>
        checks.includes(item.id),
    ).length;
    const allVisited = visited === SCRAPE_MODES.length;

    const pick = (id: ScrapeMode) => {
        const next = checks.includes(id) ? checks : [...checks, id];
        patch({
            option: id,
            checks: next,
            done: SCRAPE_MODES.every((item) => next.includes(item.id))
                ? 1
                : (state.done ?? undefined),
        });
    };

    return (
        <WidgetShell hint="四个模式都点一遍，对比正确与错误手法">
            <div className="tcm-tech-stage">
                <svg
                    className={`tcm-tech-svg tcm-tech-scrape-svg is-${mode}`}
                    viewBox="0 0 340 220"
                    role="img"
                    aria-label="刮痧操作示意：刮痧板在背部由上向下、由内向外单向均匀刮拭"
                >
                    <rect
                        className="tcm-tech-skin"
                        x="144"
                        y="14"
                        width="52"
                        height="48"
                        rx="22"
                    />
                    <path
                        className="tcm-tech-torso"
                        d="M46 212 C52 164 66 116 92 88 C112 66 138 54 170 54 C202 54 228 66 248 88 C274 116 288 164 294 212 Z"
                    />
                    <path
                        className="tcm-tech-spine"
                        d="M170 62 C168 100 172 150 170 208"
                    />
                    <path
                        className="tcm-tech-scapula"
                        d="M128 94 C138 88 148 90 152 100 M212 94 C202 88 192 90 188 100"
                    />

                    {mode === "correct" && (
                        <g className="tcm-tech-dir-guides">
                            <text
                                x="16"
                                y="28"
                                className="tcm-tech-label-strong"
                            >
                                单向 · 均匀 · 润滑
                            </text>
                            <path
                                className="tcm-tech-dir-arrow"
                                d="M144 100 V176"
                            />
                            <path
                                className="tcm-tech-dir-head"
                                d="M138 168 L144 178 L150 168"
                            />
                            <text
                                x="144"
                                y="196"
                                textAnchor="middle"
                                className="tcm-tech-label-halo"
                            >
                                由上向下
                            </text>
                            <path
                                className="tcm-tech-dir-arrow"
                                d="M152 76 L110 64"
                            />
                            <path
                                className="tcm-tech-dir-head"
                                d="M120 60 L108 64 L118 70"
                            />
                            <text
                                x="88"
                                y="48"
                                textAnchor="middle"
                                className="tcm-tech-label-halo"
                            >
                                由内向外
                            </text>
                            <path
                                className="tcm-tech-lube-drop"
                                d="M0 0 q5 7 0 11 q-5 -4 0 -11 Z"
                                transform="translate(192 82)"
                            />
                            <path
                                className="tcm-tech-lube-drop"
                                d="M0 0 q5 7 0 11 q-5 -4 0 -11 Z"
                                transform="translate(226 110)"
                            />
                            <path
                                className="tcm-tech-lube-drop"
                                d="M0 0 q5 7 0 11 q-5 -4 0 -11 Z"
                                transform="translate(190 160)"
                            />
                        </g>
                    )}

                    {mode === "correct" && (
                        <g className="tcm-tech-sha-layer">
                            {SCRAPE_SHA.map((dot, index) => (
                                <circle
                                    key={`${dot.x}-${dot.y}`}
                                    className="tcm-tech-sha-dot"
                                    cx={dot.x}
                                    cy={dot.y}
                                    r={dot.r}
                                    style={{
                                        animationDelay: `${
                                            0.2 + index * 0.26
                                        }s`,
                                    }}
                                />
                            ))}
                        </g>
                    )}

                    {mode === "forth" && (
                        <g className="tcm-tech-badmarks">
                            <text x="16" y="28" className="tcm-tech-label-warn">
                                来回乱刮 · 易伤皮肤
                            </text>
                            <path
                                className="tcm-tech-zigzag"
                                d="M196 92 L214 102 L198 114 L216 124 L200 136 L216 146 L200 158"
                            />
                            <path
                                className="tcm-tech-scratch"
                                d="M186 150 Q196 146 204 152 M188 162 Q198 158 206 164 M190 128 Q198 124 206 130"
                            />
                            <circle
                                className="tcm-tech-scatter"
                                cx="188"
                                cy="112"
                                r="3"
                            />
                            <circle
                                className="tcm-tech-scatter"
                                cx="182"
                                cy="140"
                                r="2.4"
                            />
                            <circle
                                className="tcm-tech-scatter"
                                cx="220"
                                cy="168"
                                r="2.8"
                            />
                            <circle
                                className="tcm-tech-scatter"
                                cx="192"
                                cy="180"
                                r="2.2"
                            />
                        </g>
                    )}

                    {mode === "dry" && (
                        <g className="tcm-tech-badmarks">
                            <text x="16" y="28" className="tcm-tech-label-warn">
                                无润滑 · 干刮
                            </text>
                            <path
                                className="tcm-tech-dry-streak"
                                d="M182 82 L194 90 M178 96 L192 100 M196 104 L208 112 M186 118 L200 122 M204 130 L216 138 M194 146 L208 150 M206 162 L218 166 M196 176 L208 180"
                            />
                            <path
                                className="tcm-tech-scratch"
                                d="M184 108 L214 102 M186 136 L216 130 M188 168 L218 162"
                            />
                        </g>
                    )}

                    {mode === "force" && (
                        <g className="tcm-tech-badmarks">
                            <text x="16" y="28" className="tcm-tech-label-warn">
                                用力过猛 · 疼痛
                            </text>
                            <ellipse
                                className="tcm-tech-bruise"
                                cx="208"
                                cy="132"
                                rx="20"
                                ry="34"
                            />
                            <circle
                                className="tcm-tech-bruise-dot"
                                cx="198"
                                cy="96"
                                r="3.2"
                            />
                            <circle
                                className="tcm-tech-bruise-dot"
                                cx="216"
                                cy="112"
                                r="2.6"
                            />
                            <circle
                                className="tcm-tech-bruise-dot"
                                cx="202"
                                cy="158"
                                r="3"
                            />
                            <circle
                                className="tcm-tech-bruise-dot"
                                cx="216"
                                cy="174"
                                r="2.7"
                            />
                            <path
                                className="tcm-tech-pain"
                                d="M228 90 l10 -8 M234 104 l12 -2 M226 122 l12 6 M230 144 l10 10"
                            />
                        </g>
                    )}

                    <g className="tcm-tech-board">
                        <rect
                            className="tcm-tech-board-body"
                            x="186"
                            y="66"
                            width="40"
                            height="24"
                            rx="11"
                            transform="rotate(-28 206 78)"
                        />
                        <path
                            className="tcm-tech-board-shine"
                            d="M194 74 L214 67"
                        />
                    </g>
                </svg>
            </div>

            <ChipRow
                options={SCRAPE_MODES.map((item) => ({
                    id: item.id,
                    label: item.label,
                    sub: item.sub,
                }))}
                value={mode}
                onPick={(id) => pick(id as ScrapeMode)}
            />

            <div className="tcm-tech-explain">
                <b>{guide.title}</b>
                <p>{guide.desc}</p>
            </div>
            <Note tone={guide.tone}>{guide.feedback}</Note>

            <ProgressLine
                label={`已体验 ${visited}/${SCRAPE_MODES.length} 种模式`}
                value={visited}
                max={SCRAPE_MODES.length}
            />

            <div className="tcm-tech-safety-box">
                <div className="tcm-tech-box-h">出痧观察</div>
                <ul className="tcm-tech-list">
                    <li>
                        正常出痧为皮肤散在红点、痧斑或潮红，以患者能耐受为度，不是越多越紫越好。
                    </li>
                    <li>
                        刮痧后注意保暖、适量饮水，避免立即洗冷水澡；皮肤轻微酸痛一般可自行缓解。
                    </li>
                    <li>
                        出现水疱、破皮、剧烈疼痛，或头晕心慌、出冷汗（晕刮）：立即停止，平卧保暖、评估并报告医生。
                    </li>
                </ul>
            </div>

            <div className="tcm-tech-safety-box">
                <div className="tcm-tech-box-h">禁忌与慎用</div>
                <ul className="tcm-tech-list">
                    <li>
                        皮肤破损、溃疡、感染、不明包块或严重皮肤病局部禁用；孕妇腰腹部及腰骶部禁用。
                    </li>
                    <li>
                        出血倾向、凝血障碍或服用抗凝药者禁用或慎用；极度虚弱、严重心脑血管疾病、高热、抽搐者不宜。
                    </li>
                    <li>
                        过饥、过饱、醉酒或过度疲劳时暂缓；糖尿病周围神经病变、感觉障碍者慎用，防止刮伤。
                    </li>
                    <li>
                        刮痧器具一用一消毒，避免交叉感染；操作前后评估皮肤与全身情况。
                    </li>
                </ul>
            </div>

            <Note tone={allVisited ? "ok" : "warn"}>
                {allVisited
                    ? "✓ 四种模式已对比：记住「单向、均匀、润滑、适度」，出痧不是越重越好。"
                    : `已体验 ${visited}/${SCRAPE_MODES.length} 种模式；对比错误手法，记住正确方向与力度。`}
            </Note>

            <p className="tcm-tech-disclaimer">
                本演示仅作教学示意，不替代规范操作；刮痧须先评估禁忌，由培训合格人员按医院规范执行，不自行刮痧。
            </p>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 4. 耳穴压豆定位与按压示意                                                    */
/* -------------------------------------------------------------------------- */

type EarPoint = {
    id: string;
    n: number;
    name: string;
    x: number;
    y: number;
    lx: number;
    ly: number;
    anchor: "start" | "middle" | "end";
    where: string;
    use: string;
};

const EAR_POINTS: EarPoint[] = [
    {
        id: "shenmen",
        n: 1,
        name: "神门",
        x: 178,
        y: 64,
        lx: 194,
        ly: 58,
        anchor: "start",
        where: "三角窝后 1/3 的上部（耳廓上方三角窝内）。",
        use: "安神、镇静、止痛，常用于失眠、焦虑及疼痛的辅助调理。",
    },
    {
        id: "heart",
        n: 2,
        name: "心",
        x: 174,
        y: 132,
        lx: 192,
        ly: 136,
        anchor: "start",
        where: "耳甲腔正中凹陷处。",
        use: "宁心安神，辅助调节心悸、失眠、情绪不宁等。",
    },
    {
        id: "liver",
        n: 3,
        name: "肝",
        x: 208,
        y: 108,
        lx: 226,
        ly: 112,
        anchor: "start",
        where: "耳甲艇后下部（耳轮脚上方耳甲艇内）。",
        use: "疏肝理气、明目，辅助调理情志不畅、目干涩等。",
    },
    {
        id: "spleen",
        n: 4,
        name: "脾",
        x: 198,
        y: 152,
        lx: 216,
        ly: 156,
        anchor: "start",
        where: "耳甲腔后上部。",
        use: "健脾和胃、化湿，辅助调理食欲不振、腹胀便溏等。",
    },
    {
        id: "stomach",
        n: 5,
        name: "胃",
        x: 146,
        y: 122,
        lx: 128,
        ly: 116,
        anchor: "end",
        where: "耳轮脚消失处（耳轮脚周围）。",
        use: "和胃降逆、消食，辅助调理胃脘不适、恶心嗳气等。",
    },
    {
        id: "endocrine",
        n: 6,
        name: "内分泌",
        x: 142,
        y: 178,
        lx: 126,
        ly: 182,
        anchor: "end",
        where: "屏间切迹内，耳甲腔前下部。",
        use: "调节内分泌、通经活络，常用于内分泌失调等的辅助调理。",
    },
    {
        id: "pressure",
        n: 7,
        name: "降压沟",
        x: 286,
        y: 138,
        lx: 286,
        ly: 164,
        anchor: "middle",
        where: "耳廓背面，降压沟（耳背沟）区域。",
        use: "辅助调节血压，须配合规范诊疗与血压监测，不能替代降压药。",
    },
];

const EAR_STEPS = [
    "探查敏感点：用探棒轻压耳廓，寻找压痛或敏感点，结合辨证选穴。",
    "消毒：用 75% 乙醇清洁耳廓皮肤并待干；观察有无破损、湿疹或感染。",
    "贴压：将王不留行籽粘于约 0.5 cm×0.5 cm 胶布中央，准确贴于所选耳穴。",
    "按压：拇指与食指对压，力度以酸、麻、胀、痛能耐受为度；每穴约 1–2 分钟，每日 3–5 次，按医嘱与规范执行。",
    "留置与观察：一般留置 3–5 天（夏季或多汗可适当缩短），双耳交替；防水、防胶布过敏，耳廓红肿热痛或渗液时立即取下并就医。",
];

export function EarWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const checks = state.checks ?? [];
    const active =
        EAR_POINTS.find((point) => point.id === state.option) ?? EAR_POINTS[0];
    const visitedCount = EAR_POINTS.filter((point) =>
        checks.includes(point.id),
    ).length;
    const allVisited = visitedCount === EAR_POINTS.length;
    const step = Math.min(state.step ?? 0, EAR_STEPS.length - 1);

    const pick = (id: string) => {
        const next = checks.includes(id) ? checks : [...checks, id];
        patch({
            option: id,
            checks: next,
            done:
                next.length >= EAR_POINTS.length
                    ? 1
                    : (state.done ?? undefined),
        });
    };

    return (
        <WidgetShell hint="点击耳廓上的点或穴位名，再看一遍操作步骤">
            <div className="tcm-tech-stage">
                <svg
                    className="tcm-tech-svg tcm-tech-ear-svg"
                    viewBox="0 0 340 260"
                    role="img"
                    aria-label="耳廓外侧面示意，标注神门、心、肝、脾、胃、内分泌及耳背降压沟等常用耳穴"
                >
                    <path
                        className="tcm-tech-ear-fill"
                        d="M158 28 C200 18 242 38 264 78 C284 116 282 160 260 196 C238 230 202 246 166 238 C142 232 124 216 120 194 C118 180 124 168 134 160 C126 146 124 132 130 118 C114 112 102 94 104 74 C106 54 128 36 158 28 Z"
                    />
                    <path
                        className="tcm-tech-ear-line"
                        d="M156 38 C196 26 236 44 254 82 C272 120 270 162 248 194 C228 222 196 234 166 226"
                    />
                    <path
                        className="tcm-tech-ear-line"
                        d="M156 38 C128 46 110 64 108 88 C106 106 112 120 122 130"
                    />
                    <path
                        className="tcm-tech-ear-line tcm-tech-ear-ridge"
                        d="M198 68 C168 64 142 86 138 116 C134 146 148 172 172 186 C190 196 214 192 228 178"
                    />
                    <path
                        className="tcm-tech-ear-line tcm-tech-ear-ridge"
                        d="M160 112 C180 106 200 116 204 138 C208 160 190 178 168 176 C152 174 140 160 142 144"
                    />
                    <path
                        className="tcm-tech-ear-line tcm-tech-ear-ridge"
                        d="M112 152 C126 146 140 154 142 168 C144 182 132 194 118 192"
                    />
                    <path
                        className="tcm-tech-ear-line tcm-tech-ear-ridge"
                        d="M154 110 C168 104 184 102 198 106"
                    />
                    <ellipse
                        className="tcm-tech-ear-canal"
                        cx="148"
                        cy="160"
                        rx="6"
                        ry="9"
                    />
                    <path
                        className="tcm-tech-ear-backline"
                        d="M276 100 C288 118 290 142 280 166"
                    />
                    <text
                        x="300"
                        y="112"
                        textAnchor="middle"
                        className="tcm-tech-label"
                    >
                        耳背
                    </text>

                    {EAR_POINTS.map((point) => {
                        const selected = point.id === active.id;
                        const seen = checks.includes(point.id);
                        return (
                            <g
                                key={point.id}
                                className={`tcm-tech-ear-point ${
                                    selected ? "on" : ""
                                } ${seen ? "seen" : ""}`}
                                role="button"
                                tabIndex={0}
                                aria-label={`${point.name}耳穴`}
                                aria-pressed={selected}
                                onClick={() => pick(point.id)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        pick(point.id);
                                    }
                                }}
                            >
                                {selected && (
                                    <circle
                                        className="tcm-tech-ear-halo"
                                        cx={point.x}
                                        cy={point.y}
                                        r="17"
                                    />
                                )}
                                <circle
                                    className="tcm-tech-ear-dot"
                                    cx={point.x}
                                    cy={point.y}
                                    r="10"
                                />
                                <text
                                    x={point.x}
                                    y={point.y + 3.5}
                                    textAnchor="middle"
                                    className="tcm-tech-ear-num"
                                >
                                    {point.n}
                                </text>
                                <circle
                                    className="tcm-tech-ear-hit"
                                    cx={point.x}
                                    cy={point.y}
                                    r="16"
                                />
                            </g>
                        );
                    })}

                    {active && (
                        <text
                            x={active.lx}
                            y={active.ly}
                            textAnchor={active.anchor}
                            className="tcm-tech-ear-sel-label"
                        >
                            {active.name}
                        </text>
                    )}
                </svg>
            </div>

            <div className="tcm-tech-point-grid">
                {EAR_POINTS.map((point) => {
                    const selected = point.id === active.id;
                    const seen = checks.includes(point.id);
                    return (
                        <button
                            type="button"
                            key={point.id}
                            className={`tcm-tech-point-btn ${
                                selected ? "on" : ""
                            } ${seen ? "seen" : ""}`}
                            onClick={() => pick(point.id)}
                            aria-pressed={selected}
                        >
                            <i>{point.n}</i>
                            <span>{point.name}</span>
                        </button>
                    );
                })}
            </div>

            <div className="tcm-tech-point-card">
                <div className="tcm-tech-point-head">
                    <span className="tcm-tech-point-badge">{active.n}</span>
                    <b>{active.name}</b>
                    <small>耳穴 · 示意定位</small>
                </div>
                <p>
                    <em>定位</em>
                    {active.where}
                </p>
                <p>
                    <em>常用</em>
                    {active.use}
                </p>
            </div>

            <ProgressLine
                label={`已看耳穴 ${visitedCount}/${EAR_POINTS.length}`}
                value={visitedCount}
                max={EAR_POINTS.length}
            />
            <Note tone={allVisited ? "ok" : "warn"}>
                {allVisited
                    ? "✓ 常用耳穴已浏览完；耳穴定位仅为大致区域，临床取穴以教材和带教为准。"
                    : `点选耳廓上的编号或下方穴位名，已看 ${visitedCount}/${EAR_POINTS.length}；定位以教材与临床带教为准。`}
            </Note>

            <div className="tcm-tech-sub-h">耳穴压豆操作步骤</div>
            <StepList
                steps={EAR_STEPS}
                step={step}
                onStep={(next) =>
                    patch({
                        step: next,
                        ...(next >= EAR_STEPS.length - 1
                            ? { done: 1 as const }
                            : {}),
                    })
                }
            />

            <div className="tcm-tech-safety-box">
                <div className="tcm-tech-box-h">留置与注意事项</div>
                <ul className="tcm-tech-list">
                    <li>
                        防水：洗头、洗澡时避免浸湿耳穴贴；潮湿、脱落时及时更换。
                    </li>
                    <li>
                        皮肤过敏：贴压处瘙痒、红肿、起小水疱时取下胶布，必要时就医；胶布过敏者改用防过敏胶布或慎用。
                    </li>
                    <li>
                        耳廓感染：耳廓红肿热痛、渗液或流脓时立即取下并就医，不要自行挤压或涂药。
                    </li>
                    <li>
                        按压勿过度：以酸胀能耐受为度，避免用力搓揉造成皮肤破损。
                    </li>
                    <li>
                        慎用人群：耳廓皮肤破损、湿疹、感染或严重胶布过敏者不宜；孕妇、习惯性流产史者慎用子宫、内分泌等穴，须遵医嘱。
                    </li>
                </ul>
            </div>

            <p className="tcm-tech-disclaimer">
                本演示仅作教学示意，不替代规范定位与操作；耳穴压豆须由培训合格人员按医院规范执行，出现不适应及时就医。
            </p>
        </WidgetShell>
    );
}

/* -------------------------------------------------------------------------- */
/* 5. 穴位按摩基本手法与安全                                                    */
/* -------------------------------------------------------------------------- */

const MASSAGE_TECHS = [
    {
        id: "an",
        char: "按",
        name: "按法",
        sub: "垂直按压",
        desc: "指腹或掌根垂直向下按压，逐渐加力，稳而持续，常与揉法合用为「按揉」。",
        area: "肩背、腰臀、四肢肌肉丰厚处及穴位",
        cue: "以酸胀为度，避免突然暴力或冲击式按压。",
    },
    {
        id: "mo",
        char: "摩",
        name: "摩法",
        sub: "轻摩皮肤",
        desc: "指面或掌面轻贴皮肤，做环形或直线摩动，不带动皮下组织，节奏均匀。",
        area: "胸腹、腰背（腹部操作须按规范与医嘱）",
        cue: "轻而不浮、速度均匀，以局部温热舒适为度。",
    },
    {
        id: "tui",
        char: "推",
        name: "推法",
        sub: "单向推动",
        desc: "指、掌或肘部着力，沿单一方向直线推动，压力均匀，不来回搓动。",
        area: "背部、四肢、腰臀等肌肉丰厚处",
        cue: "单向、直行、均匀，必要时配合润滑介质。",
    },
    {
        id: "rou",
        char: "揉",
        name: "揉法",
        sub: "带动皮下",
        desc: "指腹或掌根吸定皮肤，带动皮下组织做轻柔缓和的环形揉动。",
        area: "全身穴位及肌肉酸痛处，常与按法合用",
        cue: "吸定不移、动作连贯，力度柔和。",
    },
    {
        id: "na",
        char: "拿",
        name: "拿法",
        sub: "提拿筋肉",
        desc: "拇指与其余手指相对用力，提拿捏挤肌肉或肌腱，一紧一松、边拿边放。",
        area: "颈项、肩背、四肢",
        cue: "拿而不掐，松紧交替，避免指甲掐伤皮肤。",
    },
    {
        id: "dian",
        char: "点",
        name: "点法",
        sub: "集中点压",
        desc: "拇指端或屈指骨突处集中着力，点压特定穴位，刺激较强，时间宜短。",
        area: "穴位及骨缝处",
        cue: "垂直点压、由轻到重，得气（酸胀）即止。",
    },
] as const;

type MassageId = (typeof MASSAGE_TECHS)[number]["id"];

const MASSAGE_SAFETY = [
    "力度以酸胀为度，不追求剧痛；由轻到重，随时询问患者感受。",
    "每穴或每次约 1–3 分钟，循序渐进，避免长时间大力刺激。",
    "皮肤破损、感染、骨折、肿瘤局部及急性损伤处避开。",
    "孕妇合谷、三阴交、腰骶部、腹部等穴位及部位慎用或禁用，须遵医嘱。",
    "出现头晕、心慌、出冷汗、剧烈疼痛等不适立即停止，平卧休息并报告医生。",
];

const MASSAGE_TARGET_TAPS = 10;

export function MassageWidget({ card }: { card: Card }) {
    const { state, patch } = useWidgetState(card.id);
    const checks = state.checks ?? [];
    const tech =
        MASSAGE_TECHS.find((item) => item.id === state.option) ??
        MASSAGE_TECHS[0];
    const viewed = MASSAGE_TECHS.filter((item) =>
        checks.includes(item.id),
    ).length;
    const taps = Math.min(MASSAGE_TARGET_TAPS, Math.max(0, state.value ?? 0));
    const allDone =
        viewed === MASSAGE_TECHS.length && taps >= MASSAGE_TARGET_TAPS;

    const pick = (id: MassageId) => {
        const next = checks.includes(id) ? checks : [...checks, id];
        const nextViewed = MASSAGE_TECHS.filter((item) =>
            next.includes(item.id),
        ).length;
        patch({
            option: id,
            checks: next,
            done:
                nextViewed === MASSAGE_TECHS.length &&
                taps >= MASSAGE_TARGET_TAPS
                    ? 1
                    : (state.done ?? undefined),
        });
    };

    const tap = () => {
        if (taps >= MASSAGE_TARGET_TAPS) return;
        const next = taps + 1;
        patch({
            value: next,
            done:
                viewed === MASSAGE_TECHS.length && next >= MASSAGE_TARGET_TAPS
                    ? 1
                    : (state.done ?? undefined),
        });
    };

    return (
        <WidgetShell hint="六种手法逐个体验，再完成 10 次点按练习">
            <div className="tcm-tech-stage">
                <svg
                    className={`tcm-tech-svg tcm-tech-massage-svg is-${tech.id}`}
                    viewBox="0 0 340 220"
                    role="img"
                    aria-label={`穴位按摩手法示意：${tech.name}，${tech.sub}`}
                >
                    <path
                        className="tcm-tech-skin"
                        d="M16 160 Q170 148 324 160 L324 214 L16 214 Z"
                    />
                    <path
                        className="tcm-tech-skin-layer"
                        d="M16 178 Q170 166 324 178 L324 192 Q170 180 16 192 Z"
                    />
                    <path
                        className="tcm-tech-skin-deep"
                        d="M16 194 Q170 182 324 194 L324 214 L16 214 Z"
                    />
                    <path
                        className="tcm-tech-skin-line"
                        d="M16 160 Q170 148 324 160"
                    />

                    <g className="tcm-tech-massage-target">
                        <ellipse
                            className="tcm-tech-target-ring"
                            cx="170"
                            cy="158"
                            rx="24"
                            ry="8"
                        />
                        <ellipse
                            className="tcm-tech-target-soft"
                            cx="170"
                            cy="158"
                            rx="13"
                            ry="4.5"
                        />
                        <circle
                            className="tcm-tech-target-dot"
                            cx="170"
                            cy="156"
                            r="3.6"
                        />
                    </g>

                    {(tech.id === "an" || tech.id === "dian") && (
                        <g className="tcm-tech-rings">
                            <circle
                                className="tcm-tech-press-ring r1"
                                cx="170"
                                cy="156"
                                r="18"
                            />
                            <circle
                                className="tcm-tech-press-ring r2"
                                cx="170"
                                cy="156"
                                r="18"
                            />
                        </g>
                    )}

                    {(tech.id === "mo" || tech.id === "rou") && (
                        <g className="tcm-tech-circle-guide">
                            <path
                                className="tcm-tech-circle-arrow"
                                d="M142 166 A30 12 0 1 1 198 166"
                            />
                            <path
                                className="tcm-tech-circle-head"
                                d="M194 160 L202 166 L192 172"
                            />
                            <text
                                x="170"
                                y="198"
                                textAnchor="middle"
                                className="tcm-tech-label-halo"
                            >
                                {tech.id === "mo"
                                    ? "轻摩 · 环形"
                                    : "揉动 · 带动皮下"}
                            </text>
                        </g>
                    )}

                    {tech.id === "tui" && (
                        <g className="tcm-tech-tui-guide">
                            <path
                                className="tcm-tech-dir-arrow"
                                d="M112 184 H222"
                            />
                            <path
                                className="tcm-tech-dir-head"
                                d="M214 177 L224 184 L214 191"
                            />
                            <text
                                x="170"
                                y="202"
                                textAnchor="middle"
                                className="tcm-tech-label-halo"
                            >
                                单向推动
                            </text>
                        </g>
                    )}

                    {tech.id === "na" && (
                        <g className="tcm-tech-na-guide">
                            <path
                                className="tcm-tech-dir-arrow"
                                d="M126 170 L148 160 M214 170 L192 160"
                            />
                            <path
                                className="tcm-tech-dir-head"
                                d="M148 155 L154 160 L146 164 M192 155 L186 160 L194 164"
                            />
                            <text
                                x="170"
                                y="198"
                                textAnchor="middle"
                                className="tcm-tech-label-halo"
                            >
                                提拿 · 一紧一松
                            </text>
                        </g>
                    )}

                    <g className="tcm-tech-hand-group">
                        <g className="tcm-tech-hand">
                            <rect
                                className="tcm-tech-sleeve"
                                x="114"
                                y="2"
                                width="112"
                                height="48"
                                rx="18"
                            />
                            <rect
                                className="tcm-tech-hand-skin"
                                x="130"
                                y="34"
                                width="80"
                                height="64"
                                rx="26"
                            />
                            <rect
                                className="tcm-tech-hand-skin"
                                x="144"
                                y="86"
                                width="15"
                                height="52"
                                rx="7.5"
                            />
                            <rect
                                className="tcm-tech-hand-skin"
                                x="161"
                                y="86"
                                width="15"
                                height="56"
                                rx="7.5"
                            />
                            <rect
                                className="tcm-tech-hand-skin"
                                x="178"
                                y="86"
                                width="15"
                                height="52"
                                rx="7.5"
                            />
                            <g className="tcm-tech-thumb">
                                <rect
                                    className="tcm-tech-hand-skin"
                                    x="112"
                                    y="72"
                                    width="16"
                                    height="44"
                                    rx="8"
                                    transform="rotate(28 120 94)"
                                />
                            </g>
                            <path
                                className="tcm-tech-hand-line"
                                d="M152 102 V118 M169 102 V122 M186 102 V118"
                            />
                            <path
                                className="tcm-tech-hand-line"
                                d="M146 56 Q160 64 178 60"
                            />
                        </g>
                    </g>

                    <text x="212" y="150" className="tcm-tech-label-halo">
                        穴位 / 酸痛处
                    </text>
                </svg>
            </div>

            <div className="tcm-tech-tech-grid">
                {MASSAGE_TECHS.map((item) => {
                    const selected = item.id === tech.id;
                    const seen = checks.includes(item.id);
                    return (
                        <button
                            type="button"
                            key={item.id}
                            className={`tcm-tech-tech-btn ${
                                selected ? "on" : ""
                            } ${seen ? "seen" : ""}`}
                            onClick={() => pick(item.id)}
                            aria-pressed={selected}
                        >
                            <b>{item.char}</b>
                            <span>{item.name}</span>
                            <small>{item.sub}</small>
                        </button>
                    );
                })}
            </div>

            <div className="tcm-tech-explain">
                <b>
                    {tech.name}
                    <small> · {tech.sub}</small>
                </b>
                <p>{tech.desc}</p>
                <div className="tcm-tech-meta">
                    <span>适用部位</span>
                    {tech.area}
                </div>
                <div className="tcm-tech-meta">
                    <span>操作要点</span>
                    {tech.cue}
                </div>
            </div>

            <ProgressLine
                label={`已认识 ${viewed}/${MASSAGE_TECHS.length} 种手法`}
                value={viewed}
                max={MASSAGE_TECHS.length}
            />

            <div className="tcm-tech-safety-box">
                <div className="tcm-tech-box-h">安全要点</div>
                <ul className="tcm-tech-list">
                    {MASSAGE_SAFETY.map((item) => (
                        <li key={item}>{item}</li>
                    ))}
                </ul>
            </div>

            <div className="tcm-tech-practice">
                <button
                    type="button"
                    className="tcm-tech-pad"
                    onClick={tap}
                    disabled={taps >= MASSAGE_TARGET_TAPS}
                    aria-label={`点按练习，已完成 ${taps} 次，共 ${MASSAGE_TARGET_TAPS} 次`}
                >
                    {taps > 0 && (
                        <span key={taps} className="tcm-tech-pad-ripple" />
                    )}
                    <b>{taps >= MASSAGE_TARGET_TAPS ? "达标" : "点按"}</b>
                    <small>
                        {taps}/{MASSAGE_TARGET_TAPS}
                    </small>
                </button>
                <div className="tcm-tech-practice-info">
                    <b>点按练习</b>
                    <p>
                        点击左侧按压区 {MASSAGE_TARGET_TAPS}{" "}
                        次，体会「由轻到重、酸胀即止」；不是越痛越有效。
                    </p>
                    <div className="tcm-tech-practice-foot">
                        <span>
                            已练 {taps}/{MASSAGE_TARGET_TAPS}
                        </span>
                        {taps > 0 && (
                            <button
                                type="button"
                                className="iw-btn ghost sm"
                                onClick={() => patch({ value: 0 })}
                            >
                                重新练习
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <Note tone={allDone ? "ok" : "warn"}>
                {allDone
                    ? "✓ 六种手法已体验，点按练习完成；记住：力度以酸胀为度，皮肤破损避开，孕妇合谷、三阴交等穴慎用。"
                    : `已认识 ${viewed}/6 种手法，点按练习 ${taps}/${MASSAGE_TARGET_TAPS}；全部完成即点亮本互动。`}
            </Note>

            <p className="tcm-tech-disclaimer">
                本演示仅作手法示意，不替代诊疗；穴位按摩须先评估、遵医嘱，由培训合格人员指导或操作，不自行替代治疗。
            </p>
        </WidgetShell>
    );
}
