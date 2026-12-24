import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { toast } from "@/lib/toast";

import { useStudy } from "../../../components/StudyContext";
import { shuffle } from "../../../engine";
import ResultPanel, { type ResultDetail } from "../../components/ResultPanel";
import { type GameOutcome, recordGame } from "../../meta";
import {
    type ChoiceOption,
    GAME_ID,
    STEP_META,
    SYNDROME_CASES,
    SYNDROME_DISCLAIMER,
    type SyndromeCase,
} from "./cases";
import {
    canSubmitAnswer,
    type CaseVerdict,
    gradeCase,
    MIN_SYMPTOM_SELECTION,
    optionLabel,
    scoreSyndromeRun,
    symptomFeedback,
    type SyndromeScore,
} from "./logic";
// 通用实战样式（ResultPanel 的 .gr-* / .g-btn）与本 lazy chunk 一起加载。
import "../../games.css";
import "./syndrome.css";

export { GAME_ID };

type Phase = "intro" | "playing" | "result";

type CaseResult = CaseVerdict & {
    patternId: string | null;
    nursingId: string | null;
    selectedSymptoms: string[];
};

const FLOW_STEPS = ["读病例", "圈症状", "选证型", "选护则", "看解析"] as const;

function resultSubtitle(scored: SyndromeScore): string {
    const count = SYNDROME_CASES.length;
    if (scored.perfect) {
        return `${count} 个病例全部辨证正确，${scored.correctItems}/${scored.totalItems} 项全对`;
    }
    if (scored.stars === 2) {
        return `证型 ${scored.patternCorrect}/${count}、护则 ${scored.nursingCorrect}/${count}，个别鉴别点需再巩固`;
    }
    if (scored.stars === 1) {
        return `证型 ${scored.patternCorrect}/${count}、护则 ${scored.nursingCorrect}/${count}，建议回看五步解析`;
    }
    return "建议重新阅读各证型的鉴别要点与护则，再来一局";
}

export default function SyndromeGame() {
    const { subject, progress, update } = useStudy();
    const navigate = useNavigate();
    const [phase, setPhase] = useState<Phase>("intro");
    const [index, setIndex] = useState(0);
    const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
    const [patternChoice, setPatternChoice] = useState<string | null>(null);
    const [nursingChoice, setNursingChoice] = useState<string | null>(null);
    const [patternOrder, setPatternOrder] = useState<ChoiceOption[]>(() =>
        shuffle(SYNDROME_CASES[0].patternOptions),
    );
    const [nursingOrder, setNursingOrder] = useState<ChoiceOption[]>(() =>
        shuffle(SYNDROME_CASES[0].nursingOptions),
    );
    const [revealed, setRevealed] = useState(false);
    const [results, setResults] = useState<CaseResult[]>([]);
    const [outcome, setOutcome] = useState<GameOutcome | null>(null);
    const [runScore, setRunScore] = useState<SyndromeScore | null>(null);
    const startedAt = useRef(0);
    const recorded = useRef(false);
    const locked = useRef(false);
    const gameRef = useRef<HTMLDivElement>(null);
    const feedbackRef = useRef<HTMLDivElement>(null);

    const currentCase = SYNDROME_CASES[index] ?? SYNDROME_CASES[0];
    const caseResult = results.find((item) => item.caseId === currentCase.id);
    const keyFeedback = symptomFeedback(currentCase.symptoms, selectedSymptoms);
    const submitReady = canSubmitAnswer({
        selectedSymptoms,
        patternId: patternChoice,
        nursingId: nursingChoice,
    });

    const exit = useCallback(() => {
        void navigate({
            to: "/study/$subjectId/$section",
            params: { subjectId: subject.id, section: "games" },
            search: {},
        });
    }, [navigate, subject.id]);

    const start = useCallback(() => {
        recorded.current = false;
        locked.current = false;
        startedAt.current = Date.now();
        setIndex(0);
        setSelectedSymptoms([]);
        setPatternChoice(null);
        setNursingChoice(null);
        setRevealed(false);
        setResults([]);
        setOutcome(null);
        setRunScore(null);
        setPatternOrder(shuffle(SYNDROME_CASES[0].patternOptions));
        setNursingOrder(shuffle(SYNDROME_CASES[0].nursingOptions));
        setPhase("playing");
    }, []);

    const finish = useCallback(() => {
        if (recorded.current) return;
        if (results.length < SYNDROME_CASES.length) return;
        recorded.current = true;
        const scored = scoreSyndromeRun(results);
        const next = recordGame(progress, GAME_ID, {
            score: scored.score,
            stars: scored.stars,
            correct: scored.correctItems,
            total: scored.totalItems,
            durationMs: Date.now() - startedAt.current,
            completed: true,
        });
        update(() => next.progress);
        setOutcome(next);
        setRunScore(scored);
        setPhase("result");
        if (next.unlocked.length) {
            toast(
                `解锁徽章：${next.unlocked
                    .map((badge) => badge.name)
                    .join("、")}`,
            );
        }
    }, [progress, results, update]);

    const toggleSymptom = (id: string) => {
        if (revealed) return;
        setSelectedSymptoms((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
        );
    };

    const submit = () => {
        if (locked.current || revealed) return;
        if (
            !canSubmitAnswer({
                selectedSymptoms,
                patternId: patternChoice,
                nursingId: nursingChoice,
            })
        ) {
            return;
        }
        locked.current = true;
        const verdict = gradeCase(currentCase, patternChoice, nursingChoice);
        setResults((current) => [
            ...current,
            {
                ...verdict,
                patternId: patternChoice,
                nursingId: nursingChoice,
                selectedSymptoms: [...selectedSymptoms],
            },
        ]);
        setRevealed(true);
    };

    const next = () => {
        if (index + 1 >= SYNDROME_CASES.length) {
            finish();
            return;
        }
        const nextIndex = index + 1;
        const nextCase = SYNDROME_CASES[nextIndex] ?? SYNDROME_CASES[0];
        locked.current = false;
        setIndex(nextIndex);
        setSelectedSymptoms([]);
        setPatternChoice(null);
        setNursingChoice(null);
        setRevealed(false);
        setPatternOrder(shuffle(nextCase.patternOptions));
        setNursingOrder(shuffle(nextCase.nursingOptions));
    };

    useEffect(() => {
        if (phase === "intro") return;
        const node = gameRef.current;
        if (!node) return;
        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        node.scrollIntoView({
            behavior: reduce ? "auto" : "smooth",
            block: "start",
        });
    }, [phase, index]);

    useEffect(() => {
        if (!revealed) return;
        const node = feedbackRef.current;
        if (!node) return;
        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        node.scrollIntoView({
            behavior: reduce ? "auto" : "smooth",
            block: "nearest",
        });
    }, [revealed, index]);

    if (phase === "result" && outcome && runScore) {
        const details: ResultDetail[] = SYNDROME_CASES.map((item) => {
            const result = results.find((entry) => entry.caseId === item.id);
            if (!result) {
                return { title: item.title, ok: false, note: "未作答" };
            }
            const patternLabel = optionLabel(
                item.patternOptions,
                item.correctPattern,
            );
            const nursingLabel = optionLabel(
                item.nursingOptions,
                item.correctNursing,
            );
            const patternNote = result.patternOk
                ? "证型 ✓"
                : `证型 ×（应为 ${patternLabel}）`;
            const nursingNote = result.nursingOk
                ? "护则 ✓"
                : `护则 ×（应为 ${nursingLabel}）`;
            return {
                title: item.title,
                ok: result.patternOk && result.nursingOk,
                note: `${patternNote}；${nursingNote} · 本题 ${result.points}/100`,
            };
        });

        return (
            <div ref={gameRef} className="syn-game syn-result-wrap">
                <ResultPanel
                    title="辨证模拟 · 辨证施护"
                    subtitle={resultSubtitle(runScore)}
                    gameId={GAME_ID}
                    score={runScore.score}
                    stars={runScore.stars}
                    xpGained={outcome.xpGained}
                    isBest={outcome.isBest}
                    unlocked={outcome.unlocked}
                    unit="项"
                    correct={runScore.correctItems}
                    total={runScore.totalItems}
                    details={details}
                    onRetry={start}
                    onExit={exit}
                />
            </div>
        );
    }

    if (phase === "intro") {
        return (
            <div className="syn-game">
                <div className="syn-intro">
                    <span className="syn-intro-orb one" aria-hidden="true" />
                    <span className="syn-intro-orb two" aria-hidden="true" />
                    <div className="syn-intro-card">
                        <div className="syn-intro-top">
                            <button
                                type="button"
                                className="syn-back"
                                onClick={exit}
                                aria-label="返回实战大厅"
                            >
                                ←
                            </button>
                            <span className="syn-kicker">
                                中医护理 · 辨证施护
                            </span>
                        </div>
                        <h1>辨证模拟</h1>
                        <p className="syn-intro-lead">
                            四诊合参，先抓主症，再辨病位病性，确定证型与护理原则。
                            {SYNDROME_CASES.length}{" "}
                            个虚构病例，每一步都给出五步解析。
                        </p>
                        <div className="syn-flow" aria-label="游戏流程">
                            {FLOW_STEPS.map((step) => (
                                <span className="syn-flow-step" key={step}>
                                    {step}
                                </span>
                            ))}
                        </div>
                        <div className="syn-intro-stats" aria-label="游戏规模">
                            <div className="syn-stat">
                                <b>{SYNDROME_CASES.length}</b>
                                <span>虚构病例</span>
                            </div>
                            <div className="syn-stat">
                                <b>100</b>
                                <span>每例满分</span>
                            </div>
                            <div className="syn-stat">
                                <b>60 / 40</b>
                                <span>证型 / 护则</span>
                            </div>
                        </div>
                        <div className="syn-intro-grid">
                            <section className="syn-intro-panel">
                                <h2>怎么玩</h2>
                                <ul className="syn-intro-list">
                                    <li>
                                        每例先读病例，圈出至少{" "}
                                        {MIN_SYMPTOM_SELECTION}{" "}
                                        个关键症状，再选证型与护则。
                                    </li>
                                    <li>
                                        证型 60 分、护则 40
                                        分；提交后立即显示五步解析，不能修改本题。
                                    </li>
                                    <li>
                                        {SYNDROME_CASES.length} 例共{" "}
                                        {SYNDROME_CASES.length * 2} 项；全部正确
                                        3 星，≥80 分 2 星，≥50 分 1 星。
                                    </li>
                                    <li>
                                        含胸痛等警示线索的病例会明确提示先按现代急救流程评估。
                                    </li>
                                </ul>
                            </section>
                            <section className="syn-intro-panel">
                                <h2>辨证抓手</h2>
                                <div className="syn-map">
                                    <div className="syn-map-row">
                                        <span className="syn-map-label">
                                            八纲
                                        </span>
                                        <span className="syn-map-chip">
                                            表 / 里
                                        </span>
                                        <span className="syn-map-chip">
                                            寒 / 热
                                        </span>
                                        <span className="syn-map-chip">
                                            虚 / 实
                                        </span>
                                        <span className="syn-map-chip">
                                            阴 / 阳
                                        </span>
                                    </div>
                                    <div className="syn-map-row">
                                        <span className="syn-map-label">
                                            虚证
                                        </span>
                                        <span className="syn-map-chip accent">
                                            气虚
                                        </span>
                                        <span className="syn-map-chip accent">
                                            血虚
                                        </span>
                                        <span className="syn-map-chip accent">
                                            阳虚
                                        </span>
                                        <span className="syn-map-chip accent">
                                            阴虚
                                        </span>
                                    </div>
                                    <div className="syn-map-row">
                                        <span className="syn-map-label">
                                            实证
                                        </span>
                                        <span className="syn-map-chip violet">
                                            气滞
                                        </span>
                                        <span className="syn-map-chip violet">
                                            血瘀
                                        </span>
                                        <span className="syn-map-chip violet">
                                            痰湿
                                        </span>
                                        <span className="syn-map-chip violet">
                                            湿热
                                        </span>
                                    </div>
                                </div>
                            </section>
                        </div>
                        <div className="syn-intro-actions">
                            <button
                                type="button"
                                className="syn-btn primary lg"
                                onClick={start}
                            >
                                开始辨证 →
                            </button>
                        </div>
                        <p className="syn-intro-note">{SYNDROME_DISCLAIMER}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div ref={gameRef} className="syn-game">
            <header className="syn-topbar">
                <button
                    type="button"
                    className="syn-back"
                    onClick={exit}
                    aria-label="返回实战大厅"
                >
                    ←
                </button>
                <div className="syn-title">
                    <b>辨证模拟</b>
                    <span>读病例 · 辨证型 · 选护则</span>
                </div>
                <span className="syn-count">
                    病例 {index + 1} / {SYNDROME_CASES.length}
                </span>
            </header>
            <div
                className="syn-progress"
                role="progressbar"
                aria-label="病例进度"
                aria-valuemin={1}
                aria-valuemax={SYNDROME_CASES.length}
                aria-valuenow={index + 1}
            >
                <i
                    style={{
                        width: `${((index + (revealed ? 1 : 0)) / SYNDROME_CASES.length) * 100}%`,
                    }}
                />
            </div>

            <section className="syn-case" aria-labelledby="syn-case-title">
                <div className="syn-case-head">
                    <div>
                        <span className="syn-case-kicker">
                            虚构教学病例 · 非真题
                        </span>
                        <h2 id="syn-case-title">{currentCase.title}</h2>
                    </div>
                    <div className="syn-case-tags">
                        <span>
                            {currentCase.patient.age} 岁 ·{" "}
                            {currentCase.patient.sex}
                        </span>
                        <span>{currentCase.patient.setting}</span>
                    </div>
                </div>
                <p className="syn-history">{currentCase.patient.history}</p>
                <div className="syn-vitals">
                    <span className="syn-vitals-label">生命体征</span>
                    <span>{currentCase.patient.vitals}</span>
                </div>
            </section>

            <section className="syn-block" aria-labelledby="syn-symptoms-title">
                <div className="syn-block-head">
                    <div>
                        <span className="syn-step-tag" aria-hidden="true">
                            1
                        </span>
                        <h3 id="syn-symptoms-title">圈症状</h3>
                    </div>
                    <span className="syn-block-hint">
                        {revealed
                            ? `关键症状 ${keyFeedback.keyPicked}/${keyFeedback.keyTotal} 已圈中`
                            : `点击选出辨证依据，至少 ${MIN_SYMPTOM_SELECTION} 项`}
                    </span>
                </div>
                <div className="syn-symptoms">
                    {currentCase.symptoms.map((symptom) => {
                        const picked = selectedSymptoms.includes(symptom.id);
                        const state = revealed
                            ? symptom.key
                                ? picked
                                    ? "key-picked"
                                    : "key-missed"
                                : picked
                                  ? "picked"
                                  : ""
                            : picked
                              ? "picked"
                              : "";
                        return (
                            <button
                                key={symptom.id}
                                type="button"
                                className={`syn-symptom ${state}`.trim()}
                                aria-pressed={picked}
                                disabled={revealed}
                                onClick={() => toggleSymptom(symptom.id)}
                            >
                                <span
                                    className="syn-symptom-dot"
                                    aria-hidden="true"
                                />
                                <span>{symptom.label}</span>
                                {revealed && symptom.key && (
                                    <span className="syn-symptom-tag">
                                        {picked ? "关键 ✓" : "关键 · 漏选"}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
                {revealed && (
                    <p className="syn-symptom-note">
                        绿色为关键辨证依据，红色为漏选的关键症状；圈选只用于练习抓主症，不计入得分。
                    </p>
                )}
            </section>

            <section className="syn-answers" aria-label="作答">
                <fieldset className="syn-fieldset" disabled={revealed}>
                    <legend className="syn-legend">
                        <span className="syn-step-tag" aria-hidden="true">
                            2
                        </span>
                        选证型
                    </legend>
                    <div className="syn-options">
                        {patternOrder.map((option, optionIndex) => (
                            <OptionCard
                                key={option.id}
                                option={option}
                                letter={String.fromCharCode(65 + optionIndex)}
                                chosen={patternChoice === option.id}
                                correct={
                                    option.id === currentCase.correctPattern
                                }
                                revealed={revealed}
                                onPick={() => setPatternChoice(option.id)}
                                kind="pattern"
                            />
                        ))}
                    </div>
                </fieldset>

                <fieldset className="syn-fieldset" disabled={revealed}>
                    <legend className="syn-legend">
                        <span className="syn-step-tag" aria-hidden="true">
                            3
                        </span>
                        选护则
                    </legend>
                    <div className="syn-options">
                        {nursingOrder.map((option, optionIndex) => (
                            <OptionCard
                                key={option.id}
                                option={option}
                                letter={String.fromCharCode(65 + optionIndex)}
                                chosen={nursingChoice === option.id}
                                correct={
                                    option.id === currentCase.correctNursing
                                }
                                revealed={revealed}
                                onPick={() => setNursingChoice(option.id)}
                                kind="nursing"
                            />
                        ))}
                    </div>
                </fieldset>
            </section>

            {!revealed && (
                <div className="syn-submit-row">
                    <div className="syn-ready" aria-live="polite">
                        <span
                            className={
                                selectedSymptoms.length >= MIN_SYMPTOM_SELECTION
                                    ? "on"
                                    : ""
                            }
                        >
                            症状：已圈 {selectedSymptoms.length} 项
                        </span>
                        <span className={patternChoice ? "on" : ""}>
                            证型：{patternChoice ? "已选" : "未选"}
                        </span>
                        <span className={nursingChoice ? "on" : ""}>
                            护则：{nursingChoice ? "已选" : "未选"}
                        </span>
                    </div>
                    <button
                        type="button"
                        className="syn-btn primary lg"
                        onClick={submit}
                        disabled={!submitReady}
                    >
                        提交辨证
                    </button>
                    <span className="syn-submit-hint">
                        {submitReady
                            ? "提交后显示五步解析与安全提示，不能修改本题。"
                            : `请至少圈选 ${MIN_SYMPTOM_SELECTION} 个症状，并完成证型与护则选择。`}
                    </span>
                </div>
            )}

            {revealed && caseResult && (
                <div ref={feedbackRef} className="syn-feedback-anchor">
                    <CaseFeedback
                        item={currentCase}
                        result={caseResult}
                        isLast={index + 1 >= SYNDROME_CASES.length}
                        onNext={next}
                    />
                </div>
            )}
        </div>
    );
}

function OptionCard({
    option,
    letter,
    chosen,
    correct,
    revealed,
    onPick,
    kind,
}: {
    option: ChoiceOption;
    letter: string;
    chosen: boolean;
    correct: boolean;
    revealed: boolean;
    onPick: () => void;
    kind: "pattern" | "nursing";
}) {
    const state = revealed
        ? correct
            ? "correct"
            : chosen
              ? "wrong"
              : ""
        : chosen
          ? "picked"
          : "";

    return (
        <button
            type="button"
            className={`syn-option ${kind} ${state}`.trim()}
            aria-pressed={chosen}
            disabled={revealed}
            onClick={onPick}
        >
            <span className="syn-option-head">
                <span className="syn-option-letter" aria-hidden="true">
                    {letter}
                </span>
                <span className="syn-option-copy">
                    <span className="syn-option-label">{option.label}</span>
                    {option.detail && (
                        <span className="syn-option-detail">
                            {option.detail}
                        </span>
                    )}
                </span>
                {revealed && correct && (
                    <span className="syn-option-mark">正确答案</span>
                )}
                {revealed && !correct && chosen && (
                    <span className="syn-option-mark bad">你的选择</span>
                )}
                {!revealed && chosen && (
                    <span className="syn-option-mark">已选</span>
                )}
            </span>
            {revealed && (
                <span className="syn-option-why">
                    <b>{correct ? "为什么对" : "为什么不对"}</b>
                    {option.why}
                </span>
            )}
        </button>
    );
}

function CaseFeedback({
    item,
    result,
    isLast,
    onNext,
}: {
    item: SyndromeCase;
    result: CaseResult;
    isLast: boolean;
    onNext: () => void;
}) {
    const both = result.patternOk && result.nursingOk;
    const half = result.points > 0;
    const symptom = symptomFeedback(item.symptoms, result.selectedSymptoms);
    const patternLabel = optionLabel(item.patternOptions, item.correctPattern);
    const nursingLabel = optionLabel(item.nursingOptions, item.correctNursing);
    const pickedPattern = optionLabel(item.patternOptions, result.patternId);
    const pickedNursing = optionLabel(item.nursingOptions, result.nursingId);
    const missedLabels = symptom.keyMissed
        .map(
            (id) =>
                item.symptoms.find((symptomItem) => symptomItem.id === id)
                    ?.label ?? id,
        )
        .join("、");

    return (
        <section
            className={`syn-feedback ${both ? "ok" : half ? "half" : "bad"}`}
            aria-live="polite"
            aria-label="本题反馈"
        >
            <div className="syn-feedback-head">
                <span className="syn-feedback-mark" aria-hidden="true">
                    {both ? "✓" : half ? "!" : "×"}
                </span>
                <div className="syn-feedback-copy">
                    <b>
                        {both
                            ? "证型与护则都正确"
                            : half
                              ? "对了一半"
                              : "两项都需要修正"}
                    </b>
                    <span>
                        本题 {result.points} / 100 分 · 证型 60 + 护则 40
                    </span>
                </div>
                <div className="syn-feedback-symptoms">
                    <b>
                        {symptom.keyPicked}/{symptom.keyTotal}
                    </b>
                    <span>关键症状圈中</span>
                </div>
            </div>

            <div className="syn-verdicts">
                <div
                    className={`syn-verdict ${result.patternOk ? "ok" : "bad"}`}
                >
                    <span className="syn-verdict-kicker">证型</span>
                    <b>{patternLabel}</b>
                    <span>
                        {result.patternOk
                            ? "选择正确"
                            : `你选的是 ${pickedPattern}`}
                    </span>
                </div>
                <div
                    className={`syn-verdict ${result.nursingOk ? "ok" : "bad"}`}
                >
                    <span className="syn-verdict-kicker">护则</span>
                    <b>{nursingLabel}</b>
                    <span>
                        {result.nursingOk
                            ? "选择正确"
                            : `你选的是 ${pickedNursing}`}
                    </span>
                </div>
            </div>

            {missedLabels && (
                <p className="syn-missed">漏选的关键症状：{missedLabels}</p>
            )}

            <ol className="syn-steps">
                {STEP_META.map((step) => (
                    <li className="syn-step" key={step.id}>
                        <span className="syn-step-index" aria-hidden="true">
                            {step.mark}
                        </span>
                        <div className="syn-step-body">
                            <div className="syn-step-title">
                                <span aria-hidden="true">{step.icon}</span>
                                <b>{step.label}</b>
                                <small>{step.hint}</small>
                            </div>
                            <p>{item.steps[step.id]}</p>
                        </div>
                    </li>
                ))}
            </ol>

            <div
                className={`syn-safety ${
                    item.safety.redFlag ? "urgent" : ""
                }`.trim()}
                role="note"
            >
                <div className="syn-safety-head">
                    <span aria-hidden="true">🛡️</span>
                    <b>安全提示</b>
                    {item.safety.redFlag && (
                        <span className="syn-safety-badge">
                            先急救 · 后辨证
                        </span>
                    )}
                </div>
                <p>{item.safety.text}</p>
            </div>

            <div className="syn-next-row">
                <button
                    type="button"
                    className="syn-btn primary lg"
                    onClick={onNext}
                >
                    {isLast ? "查看结算" : "下一病例"}
                </button>
                <span className="syn-next-hint">
                    {isLast
                        ? "完成后记录本局成绩与徽章。"
                        : "下一病例会重新洗牌选项，避免只记位置。"}
                </span>
            </div>
        </section>
    );
}
