import { useNavigate } from "@tanstack/react-router";
import {
    type CSSProperties,
    type DragEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import { toast } from "@/lib/toast";

import { useStudy } from "../../../components/StudyContext";
import ResultPanel, { type ResultDetail } from "../../components/ResultPanel";
import { type GameOutcome, recordGame } from "../../meta";
import {
    cycleFor,
    type CycleKind,
    cycleSummary,
    cycleTitle,
    ELEMENT_META,
    type ElementId,
    ELEMENTS,
    FIVE_CLEAN_TOTAL,
    type FiveScore,
    isElementId,
    nextHint,
    OVERCOME_CYCLE,
    placementError,
    placementSuccess,
    QUIZ_QUESTIONS,
    type QuizQuestion,
    scoreFiveRun,
} from "./logic";
// 通用实战样式（ResultPanel 的 .gr-* / .g-btn）与本 lazy chunk 一起加载。
import "../../games.css";
import "./five.css";

export const GAME_ID = "tcm-five";

type Phase = "intro" | "generate" | "overcome" | "quiz" | "result";

type CycleFeedback = {
    status: "ok" | "bad" | "info";
    text: string;
};

type QuizAnswer = {
    questionId: string;
    selected: number;
    ok: boolean;
};

type Point = { x: number; y: number };

const RING_VIEW = 440;

/** 圆环上五个位置的中心点（viewBox 440×440），1 在正上方，顺时针排列 */
const RING_POINTS: readonly Point[] = [
    { x: 220, y: 70 },
    { x: 362.7, y: 173.6 },
    { x: 308.2, y: 341.4 },
    { x: 131.8, y: 341.4 },
    { x: 77.3, y: 173.6 },
];

/** 入门示意图里五个五行节点，按外环相生次序摆放 */
const DIAGRAM_POINTS: Record<ElementId, Point> = {
    wood: { x: 220, y: 70 },
    fire: { x: 362.7, y: 173.6 },
    earth: { x: 308.2, y: 341.4 },
    metal: { x: 131.8, y: 341.4 },
    water: { x: 77.3, y: 173.6 },
};

const PHASE_STEPS = [
    { id: "generate", label: "相生" },
    { id: "overcome", label: "相克" },
    { id: "quiz", label: "速答" },
] as const;

const PHASE_SUBTITLE: Record<"generate" | "overcome" | "quiz", string> = {
    generate: "第 1 轮 · 相生环",
    overcome: "第 2 轮 · 相克环",
    quiz: "第 3 轮 · 关系速答",
};

const QUIZ_KIND_LABEL: Record<QuizQuestion["kind"], string> = {
    single: "单选题",
    judge: "判断题",
};

function elStyle(color: string): CSSProperties {
    return { "--five-el": color } as CSSProperties;
}

function pointStyle(point: Point): CSSProperties {
    return {
        left: `${(point.x / RING_VIEW) * 100}%`,
        top: `${(point.y / RING_VIEW) * 100}%`,
    };
}

/** 把节点之间的连线两端各缩进 trim，给箭头和节点留出空隙 */
function trimSegment(from: Point, to: Point, trim: number) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    return {
        x1: from.x + ux * trim,
        y1: from.y + uy * trim,
        x2: to.x - ux * trim,
        y2: to.y - uy * trim,
    };
}

function resultSubtitle(stars: number): string {
    if (stars >= 3) return "生克有序，乘侮分明——五行关系已经能灵活运用";
    if (stars === 2) return "生克方向清楚，再练一次乘侮辨析会更稳";
    return "先记牢相生、相克两条环，再分清相乘与相侮";
}

function buildResultDetails(
    generateMistakes: number,
    overcomeMistakes: number,
    answers: readonly QuizAnswer[],
): ResultDetail[] {
    const cycleDetails: ResultDetail[] = [
        {
            title: "相生环 · 木火土金水",
            ok: generateMistakes === 0,
            note:
                generateMistakes === 0
                    ? `一次排对：${cycleSummary("generate")}`
                    : `纠错 ${generateMistakes} 次；正确次序：${cycleSummary("generate")}`,
        },
        {
            title: "相克环 · 木土水火金",
            ok: overcomeMistakes === 0,
            note:
                overcomeMistakes === 0
                    ? `一次排对：${cycleSummary("overcome")}`
                    : `纠错 ${overcomeMistakes} 次；正确次序：${cycleSummary("overcome")}`,
        },
    ];

    const quizDetails: ResultDetail[] = QUIZ_QUESTIONS.map(
        (question, index) => {
            const answer = answers.find(
                (item) => item.questionId === question.id,
            );
            const correctText = `${String.fromCharCode(65 + question.answer)}. ${question.options[question.answer]}`;
            if (!answer) {
                return {
                    title: `速答 ${index + 1} · ${question.tag}`,
                    ok: false,
                    note: `未作答；正确答案：${correctText}`,
                };
            }
            if (answer.ok) {
                return {
                    title: `速答 ${index + 1} · ${question.tag}`,
                    ok: true,
                    note: `答对：${question.explanation}`,
                };
            }
            const picked = question.options[answer.selected] ?? "—";
            return {
                title: `速答 ${index + 1} · ${question.tag}`,
                ok: false,
                note: `你选「${picked}」，正确答案「${correctText}」；${question.explanation}`,
            };
        },
    );

    return [...cycleDetails, ...quizDetails];
}

export default function FiveElementsGame() {
    const { subject, progress, update } = useStudy();
    const navigate = useNavigate();

    const [phase, setPhase] = useState<Phase>("intro");
    const [runKey, setRunKey] = useState(0);
    const [generateMistakes, setGenerateMistakes] = useState(0);
    const [overcomeMistakes, setOvercomeMistakes] = useState(0);
    const [placedCount, setPlacedCount] = useState(0);
    const [quizIndex, setQuizIndex] = useState(0);
    const [quizChoice, setQuizChoice] = useState<number | null>(null);
    const [quizAnswers, setQuizAnswers] = useState<QuizAnswer[]>([]);
    const [quizCombo, setQuizCombo] = useState(0);
    const [quizBestCombo, setQuizBestCombo] = useState(0);
    const [outcome, setOutcome] = useState<GameOutcome | null>(null);
    const [scored, setScored] = useState<FiveScore | null>(null);
    const startedAtRef = useRef(0);
    const recordedRef = useRef(false);
    const quizFeedbackRef = useRef<HTMLDivElement>(null);

    const exit = useCallback(() => {
        void navigate({
            to: "/study/$subjectId/$section",
            params: { subjectId: subject.id, section: "games" },
            search: {},
        });
    }, [navigate, subject.id]);

    const start = useCallback(() => {
        recordedRef.current = false;
        startedAtRef.current = Date.now();
        setGenerateMistakes(0);
        setOvercomeMistakes(0);
        setPlacedCount(0);
        setQuizIndex(0);
        setQuizChoice(null);
        setQuizAnswers([]);
        setQuizCombo(0);
        setQuizBestCombo(0);
        setOutcome(null);
        setScored(null);
        setRunKey((value) => value + 1);
        setPhase("generate");
    }, []);

    const finishCycle = useCallback((kind: CycleKind, mistakes: number) => {
        setPlacedCount(0);
        if (kind === "generate") {
            setGenerateMistakes(mistakes);
            setPhase("overcome");
            return;
        }
        setOvercomeMistakes(mistakes);
        setQuizIndex(0);
        setQuizChoice(null);
        setQuizAnswers([]);
        setQuizCombo(0);
        setQuizBestCombo(0);
        setPhase("quiz");
    }, []);

    const quizCorrect = quizAnswers.filter((item) => item.ok).length;
    const currentQuestion = QUIZ_QUESTIONS[quizIndex] ?? QUIZ_QUESTIONS[0];
    const currentAnsweredOk =
        quizChoice !== null && quizChoice === currentQuestion.answer;

    const finish = () => {
        if (recordedRef.current) return;
        recordedRef.current = true;

        const result = scoreFiveRun({
            generateMistakes,
            overcomeMistakes,
            quizCorrect,
            quizTotal: QUIZ_QUESTIONS.length,
            completed: true,
        });
        const cleanRounds =
            (generateMistakes === 0 ? 1 : 0) + (overcomeMistakes === 0 ? 1 : 0);
        const next = recordGame(progress, GAME_ID, {
            score: result.score,
            stars: result.stars,
            correct: cleanRounds + quizCorrect,
            total: FIVE_CLEAN_TOTAL,
            durationMs: Math.max(1000, Date.now() - startedAtRef.current),
            combo: quizBestCombo,
            nearMiss: generateMistakes + overcomeMistakes,
            completed: true,
        });
        update(() => next.progress);
        setScored(result);
        setOutcome(next);
        setPhase("result");
        if (next.unlocked.length) {
            toast(
                `解锁徽章：${next.unlocked
                    .map((badge) => badge.name)
                    .join("、")}`,
            );
        }
    };

    const advanceQuiz = () => {
        if (quizChoice === null) return;
        if (quizIndex + 1 >= QUIZ_QUESTIONS.length) {
            finish();
            return;
        }
        setQuizIndex((value) => value + 1);
        setQuizChoice(null);
    };

    const chooseOption = (optionIndex: number) => {
        if (quizChoice !== null) return;
        if (!currentQuestion) return;
        const ok = optionIndex === currentQuestion.answer;
        setQuizChoice(optionIndex);
        setQuizAnswers((current) => [
            ...current,
            {
                questionId: currentQuestion.id,
                selected: optionIndex,
                ok,
            },
        ]);
        if (ok) {
            const nextCombo = quizCombo + 1;
            setQuizCombo(nextCombo);
            setQuizBestCombo((best) => Math.max(best, nextCombo));
        } else {
            setQuizCombo(0);
        }
    };

    useEffect(() => {
        if (phase !== "quiz" || quizChoice === null) return;
        const node = quizFeedbackRef.current;
        if (!node) return;
        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        node.scrollIntoView({
            behavior: reduce ? "auto" : "smooth",
            block: "nearest",
        });
    }, [phase, quizChoice]);

    if (phase === "intro") {
        return (
            <div className="five-root five-intro">
                <div className="five-intro-glow" aria-hidden="true" />
                <div className="five-intro-card">
                    <header className="five-intro-head">
                        <div className="five-kicker">
                            中医基础理论 · 五行学说
                        </div>
                        <h1>五行生克</h1>
                        <p className="five-intro-lead">
                            木、火、土、金、水，不是五种具体的物质，而是五类属性的归纳模型。五行以「相生」「相克」说明脏腑之间的联系与疾病传变；先读懂生克图，再把两条循环亲手排出来。
                        </p>
                    </header>

                    <div className="five-intro-body">
                        <div className="five-intro-visual">
                            <FiveDiagram />
                            <div
                                className="five-intro-legend"
                                aria-hidden="true"
                            >
                                <span>
                                    <i className="gen" />
                                    外环 · 相生
                                </span>
                                <span>
                                    <i className="ke" />
                                    内星 · 相克
                                </span>
                                <span>
                                    <i className="node" />
                                    节点 · 五行—五脏
                                </span>
                            </div>
                        </div>

                        <div className="five-intro-side">
                            <ol className="five-intro-steps">
                                <li>
                                    <span
                                        className="five-intro-step-n"
                                        aria-hidden="true"
                                    >
                                        1
                                    </span>
                                    <div>
                                        <b>相生环 · 顺时针</b>
                                        <small>
                                            一行对另一行资生、促进，如木生火、火生土；生我者为母，我生者为子。
                                        </small>
                                    </div>
                                </li>
                                <li>
                                    <span
                                        className="five-intro-step-n"
                                        aria-hidden="true"
                                    >
                                        2
                                    </span>
                                    <div>
                                        <b>相克环 · 所胜与所不胜</b>
                                        <small>
                                            一行对另一行克制、制约，如木克土、土克水；我克者为所胜，克我者为所不胜。
                                        </small>
                                    </div>
                                </li>
                                <li>
                                    <span
                                        className="five-intro-step-n"
                                        aria-hidden="true"
                                    >
                                        3
                                    </span>
                                    <div>
                                        <b>
                                            关系速答 · {QUIZ_QUESTIONS.length}{" "}
                                            题
                                        </b>
                                        <small>
                                            用情境题辨析相生、相克、相乘与相侮，每题即时反馈并给出解析。
                                        </small>
                                    </div>
                                </li>
                            </ol>

                            <div className="five-intro-actions">
                                <button
                                    type="button"
                                    className="g-btn primary lg"
                                    onClick={start}
                                >
                                    开始五行挑战
                                </button>
                                <button
                                    type="button"
                                    className="g-btn ghost"
                                    onClick={exit}
                                >
                                    返回游戏大厅
                                </button>
                            </div>
                            <p className="five-intro-note">
                                概念教学游戏 · 约 3 分钟 · 支持拖拽与点选 ·
                                临床辨证以四诊合参为准，本游戏不替代规范诊疗。
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (phase === "result") {
        if (!outcome || !scored) return null;
        const details = buildResultDetails(
            generateMistakes,
            overcomeMistakes,
            quizAnswers,
        );
        const cleanRounds =
            (generateMistakes === 0 ? 1 : 0) + (overcomeMistakes === 0 ? 1 : 0);
        return (
            <div className="five-root five-result">
                <ResultPanel
                    title="五行生克 · 中医基础"
                    subtitle={resultSubtitle(scored.stars)}
                    gameId={GAME_ID}
                    score={scored.score}
                    stars={scored.stars}
                    xpGained={outcome.xpGained}
                    isBest={outcome.isBest}
                    unlocked={outcome.unlocked}
                    unit="项"
                    correct={cleanRounds + quizCorrect}
                    total={FIVE_CLEAN_TOTAL}
                    details={details}
                    onRetry={start}
                    onExit={exit}
                />
            </div>
        );
    }

    const phaseIndex = PHASE_STEPS.findIndex((step) => step.id === phase);

    return (
        <div className="five-root five-game">
            <header className="game-topbar five-topbar">
                <button
                    type="button"
                    className="g-back"
                    onClick={exit}
                    aria-label="返回小游戏"
                >
                    ←
                </button>
                <div className="game-topbar-copy">
                    <b>五行生克</b>
                    <span>{PHASE_SUBTITLE[phase]}</span>
                </div>
                <span className="five-count">
                    {phase === "quiz"
                        ? `${quizIndex + 1} / ${QUIZ_QUESTIONS.length}`
                        : `已排 ${placedCount} / 5`}
                </span>
            </header>

            <ol className="five-stepbar" aria-label="挑战进度">
                {PHASE_STEPS.map((step, index) => (
                    <li
                        key={step.id}
                        className={`five-step ${
                            index < phaseIndex ? "done" : ""
                        } ${index === phaseIndex ? "on" : ""}`}
                        aria-current={index === phaseIndex ? "step" : undefined}
                    >
                        <span aria-hidden="true">
                            {index < phaseIndex ? "✓" : index + 1}
                        </span>
                        {step.label}
                    </li>
                ))}
            </ol>

            {(phase === "generate" || phase === "overcome") && (
                <CycleRound
                    key={`${runKey}-${phase}`}
                    kind={phase}
                    onCountChange={setPlacedCount}
                    onDone={(mistakes) => finishCycle(phase, mistakes)}
                />
            )}

            {phase === "quiz" && (
                <div className="five-quiz">
                    <div className="five-quiz-top">
                        <div className="five-quiz-dots" aria-hidden="true">
                            {QUIZ_QUESTIONS.map((question, index) => {
                                const answer = quizAnswers[index];
                                return (
                                    <span
                                        key={question.id}
                                        className={`five-quiz-dot ${
                                            answer
                                                ? answer.ok
                                                    ? "ok"
                                                    : "bad"
                                                : ""
                                        } ${index === quizIndex ? "on" : ""}`}
                                    />
                                );
                            })}
                        </div>
                        <div className="five-quiz-meta">
                            {quizCombo >= 2 && (
                                <span className="five-combo">
                                    连击 ×{quizCombo}
                                </span>
                            )}
                            <span>
                                已答 {quizAnswers.length} /{" "}
                                {QUIZ_QUESTIONS.length}
                            </span>
                        </div>
                    </div>

                    <section
                        className="five-question"
                        aria-labelledby="five-question-stem"
                    >
                        <div className="five-q-tags">
                            <span
                                className={`five-q-kind ${currentQuestion.kind}`}
                            >
                                {QUIZ_KIND_LABEL[currentQuestion.kind]}
                            </span>
                            <span className="five-q-tag">
                                {currentQuestion.tag}
                            </span>
                            <span className="five-q-index">
                                第 {quizIndex + 1} / {QUIZ_QUESTIONS.length} 题
                            </span>
                        </div>
                        <h2 id="five-question-stem">{currentQuestion.stem}</h2>
                        <div
                            className={`five-options ${
                                currentQuestion.kind === "judge" ? "judge" : ""
                            }`}
                            role="group"
                            aria-label="选项"
                        >
                            {currentQuestion.options.map(
                                (option, optionIndex) => {
                                    const answered = quizChoice !== null;
                                    const isCorrect =
                                        optionIndex === currentQuestion.answer;
                                    const isPicked = quizChoice === optionIndex;
                                    const state = answered
                                        ? isCorrect
                                            ? "correct"
                                            : isPicked
                                              ? "wrong"
                                              : "dim"
                                        : "";
                                    return (
                                        <button
                                            key={`${currentQuestion.id}-${option}`}
                                            type="button"
                                            className={`five-option ${state}`}
                                            onClick={() =>
                                                chooseOption(optionIndex)
                                            }
                                            disabled={answered}
                                            aria-pressed={isPicked}
                                        >
                                            <span
                                                className="five-option-key"
                                                aria-hidden="true"
                                            >
                                                {String.fromCharCode(
                                                    65 + optionIndex,
                                                )}
                                            </span>
                                            <span className="five-option-text">
                                                {option}
                                            </span>
                                            {answered && isCorrect && (
                                                <span
                                                    className="five-option-mark"
                                                    aria-label="正确答案"
                                                >
                                                    ✓
                                                </span>
                                            )}
                                            {answered &&
                                                isPicked &&
                                                !isCorrect && (
                                                    <span
                                                        className="five-option-mark bad"
                                                        aria-label="你的选择"
                                                    >
                                                        ×
                                                    </span>
                                                )}
                                        </button>
                                    );
                                },
                            )}
                        </div>

                        {quizChoice !== null && (
                            <div
                                ref={quizFeedbackRef}
                                className={`five-quiz-feedback ${
                                    currentAnsweredOk ? "ok" : "bad"
                                }`}
                                role="status"
                                aria-live="polite"
                            >
                                <div className="five-qf-head">
                                    <span
                                        className="five-qf-mark"
                                        aria-hidden="true"
                                    >
                                        {currentAnsweredOk ? "✓" : "×"}
                                    </span>
                                    <b>
                                        {currentAnsweredOk
                                            ? "回答正确"
                                            : "回答错误"}
                                    </b>
                                    {!currentAnsweredOk && (
                                        <span className="five-qf-answer">
                                            正确答案：{" "}
                                            {String.fromCharCode(
                                                65 + currentQuestion.answer,
                                            )}
                                            .{" "}
                                            {
                                                currentQuestion.options[
                                                    currentQuestion.answer
                                                ]
                                            }
                                        </span>
                                    )}
                                </div>
                                <p>{currentQuestion.explanation}</p>
                                <div className="five-qf-foot">
                                    <button
                                        type="button"
                                        className="g-btn primary"
                                        onClick={advanceQuiz}
                                    >
                                        {quizIndex + 1 >= QUIZ_QUESTIONS.length
                                            ? "查看结算 →"
                                            : "下一题 →"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>

                    {quizChoice === null && (
                        <p className="five-stage-help">
                            选择后立即判定并显示解析；答对可累积连击。
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

/* ---------------- 入门示意图 ---------------- */

function FiveDiagram() {
    const generateEdges = ELEMENTS.map((meta, index) => ({
        from: meta.id,
        to: ELEMENTS[(index + 1) % ELEMENTS.length].id,
    }));
    const overcomeEdges = OVERCOME_CYCLE.map((id, index) => ({
        from: id,
        to: OVERCOME_CYCLE[(index + 1) % OVERCOME_CYCLE.length],
    }));

    return (
        <svg
            className="five-diagram"
            viewBox="0 0 440 440"
            role="img"
            aria-label="五行生克示意图：木、火、土、金、水五个节点围成一圈，外环顺时针箭头表示相生，内星交叉箭头表示相克。"
        >
            <defs>
                <radialGradient id="five-diagram-bg" cx="50%" cy="46%" r="58%">
                    <stop offset="0%" stopColor="#12304a" />
                    <stop offset="58%" stopColor="#0a1628" />
                    <stop offset="100%" stopColor="#08111f" />
                </radialGradient>
                <radialGradient
                    id="five-diagram-glow"
                    cx="50%"
                    cy="46%"
                    r="50%"
                >
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.2" />
                    <stop offset="72%" stopColor="#2dd4bf" stopOpacity="0" />
                </radialGradient>
                <marker
                    id="five-diagram-arrow-gen"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                >
                    <path d="M 0 0 L 10 5 L 0 10 Z" fill="#2dd4bf" />
                </marker>
                <marker
                    id="five-diagram-arrow-ke"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                >
                    <path d="M 0 0 L 10 5 L 0 10 Z" fill="#fbbf24" />
                </marker>
            </defs>

            <circle cx="220" cy="220" r="212" fill="url(#five-diagram-bg)" />
            <circle cx="220" cy="220" r="146" fill="url(#five-diagram-glow)" />
            <circle cx="220" cy="220" r="196" className="five-diagram-orbit" />
            <circle
                cx="220"
                cy="220"
                r="174"
                className="five-diagram-orbit inner"
            />

            {overcomeEdges.map((edge) => {
                const segment = trimSegment(
                    DIAGRAM_POINTS[edge.from],
                    DIAGRAM_POINTS[edge.to],
                    46,
                );
                return (
                    <line
                        key={`ke-${edge.from}-${edge.to}`}
                        x1={segment.x1}
                        y1={segment.y1}
                        x2={segment.x2}
                        y2={segment.y2}
                        className="five-diagram-line ke"
                        markerEnd="url(#five-diagram-arrow-ke)"
                    />
                );
            })}

            {generateEdges.map((edge) => {
                const segment = trimSegment(
                    DIAGRAM_POINTS[edge.from],
                    DIAGRAM_POINTS[edge.to],
                    43,
                );
                return (
                    <line
                        key={`gen-${edge.from}-${edge.to}`}
                        x1={segment.x1}
                        y1={segment.y1}
                        x2={segment.x2}
                        y2={segment.y2}
                        className="five-diagram-line gen"
                        markerEnd="url(#five-diagram-arrow-gen)"
                    />
                );
            })}

            <circle cx="220" cy="220" r="42" className="five-diagram-core" />
            <text
                x="220"
                y="216"
                textAnchor="middle"
                className="five-diagram-core-main"
            >
                五行
            </text>
            <text
                x="220"
                y="233"
                textAnchor="middle"
                className="five-diagram-core-sub"
            >
                生克制化
            </text>

            {ELEMENTS.map((meta) => {
                const point = DIAGRAM_POINTS[meta.id];
                return (
                    <g key={meta.id} className="five-diagram-node">
                        <circle
                            cx={point.x}
                            cy={point.y}
                            r="43"
                            fill={meta.color}
                            opacity="0.09"
                        />
                        <circle
                            cx={point.x}
                            cy={point.y}
                            r="34"
                            fill="#0b1729"
                            stroke={meta.color}
                            strokeWidth="2"
                        />
                        <text
                            x={point.x}
                            y={point.y - 4}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="23"
                            fontWeight="900"
                            fill={meta.color}
                        >
                            {meta.label}
                        </text>
                        <text
                            x={point.x}
                            y={point.y + 17}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="700"
                            fill="#93a7c4"
                        >
                            {meta.organ}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}

/* ---------------- 相生 / 相克循环拖拽 ---------------- */

function CycleRound({
    kind,
    onCountChange,
    onDone,
}: {
    kind: CycleKind;
    onCountChange: (count: number) => void;
    onDone: (mistakes: number) => void;
}) {
    const cycle = cycleFor(kind);
    const title = cycleTitle(kind);
    const [placed, setPlaced] = useState<(ElementId | null)[]>(() =>
        Array.from({ length: cycle.length }, () => null),
    );
    const [selected, setSelected] = useState<ElementId | null>(null);
    const [dragging, setDragging] = useState<ElementId | null>(null);
    const [dragOver, setDragOver] = useState<number | null>(null);
    const [mistakes, setMistakes] = useState(0);
    const [feedback, setFeedback] = useState<CycleFeedback | null>(null);
    const [hintOpen, setHintOpen] = useState(false);

    const placedCount = placed.filter((id) => id !== null).length;
    const used = new Set<ElementId>(
        placed.filter((id): id is ElementId => id !== null),
    );
    const nextEmpty = placed.indexOf(null);
    const done = nextEmpty === -1;

    useEffect(() => {
        onCountChange(placedCount);
    }, [placedCount, onCountChange]);

    const place = (slotIndex: number, elementId: ElementId) => {
        if (done) return;
        if (placed[slotIndex]) return;
        if (used.has(elementId)) return;
        const expected = cycle[slotIndex];
        if (!expected) return;

        if (elementId === expected) {
            const nextPlaced = placed.slice();
            nextPlaced[slotIndex] = elementId;
            setPlaced(nextPlaced);
            setSelected(null);
            setDragging(null);
            setDragOver(null);
            setHintOpen(false);
            const complete = nextPlaced.every((item) => item !== null);
            setFeedback({
                status: "ok",
                text: complete
                    ? `${title}环完成！${cycleSummary(kind)}。`
                    : placementSuccess(kind, slotIndex),
            });
            return;
        }

        setMistakes((count) => count + 1);
        setSelected(null);
        setDragging(null);
        setDragOver(null);
        setFeedback({
            status: "bad",
            text: placementError(kind, slotIndex, elementId),
        });
    };

    const pickTile = (elementId: ElementId) => {
        if (used.has(elementId) || done) return;
        setFeedback(null);
        setSelected((current) => (current === elementId ? null : elementId));
    };

    const handleDragStart = (
        event: DragEvent<HTMLButtonElement>,
        elementId: ElementId,
    ) => {
        if (used.has(elementId) || done) {
            event.preventDefault();
            return;
        }
        event.dataTransfer.setData("text/plain", elementId);
        event.dataTransfer.effectAllowed = "move";
        setDragging(elementId);
        setSelected(null);
        setFeedback(null);
    };

    const handleDragEnd = () => {
        setDragging(null);
        setDragOver(null);
    };

    const handleDragOver = (
        event: DragEvent<HTMLButtonElement>,
        slotIndex: number,
    ) => {
        if (placed[slotIndex] || done) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setDragOver((current) => (current === slotIndex ? current : slotIndex));
    };

    const handleDragLeave = (slotIndex: number) => {
        setDragOver((current) => (current === slotIndex ? null : current));
    };

    const handleDrop = (
        event: DragEvent<HTMLButtonElement>,
        slotIndex: number,
    ) => {
        event.preventDefault();
        const raw = event.dataTransfer.getData("text/plain") || dragging || "";
        setDragging(null);
        setDragOver(null);
        if (!isElementId(raw)) {
            setFeedback({
                status: "info",
                text: "没有读到五行牌，请重新拖拽或先点牌再点位置。",
            });
            return;
        }
        place(slotIndex, raw);
    };

    const handleSlotClick = (slotIndex: number) => {
        if (placed[slotIndex] || done) return;
        if (!selected) {
            setFeedback({
                status: "info",
                text: "先从下方选一枚五行牌，再点这个位置；也可以直接拖拽。",
            });
            return;
        }
        place(slotIndex, selected);
    };

    const idleText = done
        ? `${title}环已排好，点下方按钮继续。`
        : selected
          ? `已选「${ELEMENT_META[selected].label}」，点圆环上的空位放下；再点一次可取消。`
          : "拖动五行牌到圆环空位，或先点牌再点位置。";

    const feedbackTitle =
        feedback?.status === "ok"
            ? done
                ? "完成"
                : "就位"
            : feedback?.status === "bad"
              ? "顺序不对"
              : "操作提示";

    const roundNo = kind === "generate" ? 1 : 2;
    const roundDesc =
        kind === "generate"
            ? "从「木」开始，把五枚五行牌按相生次序排成一圈。相生即资生、促进：木生火、火生土，依次向前。"
            : "从「木」开始，把五枚五行牌按相克次序排成一圈。相克即克制、制约：木克土、土克水，依次向前。";

    return (
        <div className="five-round">
            <header className="five-round-head">
                <div>
                    <span className="five-round-kicker">
                        第 {roundNo} 轮 · {title}环
                    </span>
                    <h2>{kind === "generate" ? "五行相生环" : "五行相克环"}</h2>
                </div>
                <button
                    type="button"
                    className={`five-hint-btn ${hintOpen ? "on" : ""}`}
                    onClick={() => setHintOpen((open) => !open)}
                    disabled={done}
                    aria-pressed={hintOpen}
                >
                    提示
                </button>
            </header>

            <p className="five-round-desc">{roundDesc}</p>

            {kind === "overcome" && (
                <div className="five-sheng">
                    <b>所胜 / 所不胜</b>
                    <span>
                        我克者为「所胜」，克我者为「所不胜」。以木为例：土为木之所胜，金为木之所不胜。
                    </span>
                </div>
            )}

            {hintOpen && !done && (
                <div className="five-hint" role="status">
                    <span className="five-hint-tag">提示</span>
                    <span>{nextHint(kind, placedCount)}</span>
                </div>
            )}

            <div className="five-cycle-stage">
                <svg
                    className="five-ring-svg"
                    viewBox={`0 0 ${RING_VIEW} ${RING_VIEW}`}
                    role="img"
                    aria-label={`${title}环示意图：从木开始，顺时针排列五个位置`}
                >
                    <defs>
                        <radialGradient
                            id={`five-ring-glow-${kind}`}
                            cx="50%"
                            cy="50%"
                            r="50%"
                        >
                            <stop
                                offset="0%"
                                stopColor={
                                    kind === "generate" ? "#2dd4bf" : "#fbbf24"
                                }
                                stopOpacity="0.16"
                            />
                            <stop
                                offset="70%"
                                stopColor="#0a1526"
                                stopOpacity="0"
                            />
                        </radialGradient>
                        <marker
                            id={`five-ring-arrowhead-${kind}`}
                            viewBox="0 0 10 10"
                            refX="8"
                            refY="5"
                            markerWidth="6.5"
                            markerHeight="6.5"
                            orient="auto"
                        >
                            <path
                                d="M 0 0 L 10 5 L 0 10 Z"
                                fill={
                                    kind === "generate" ? "#2dd4bf" : "#fbbf24"
                                }
                            />
                        </marker>
                    </defs>
                    <circle
                        cx="220"
                        cy="220"
                        r="198"
                        fill={`url(#five-ring-glow-${kind})`}
                    />
                    <circle
                        cx="220"
                        cy="220"
                        r="150"
                        className="five-ring-dash"
                    />
                    {RING_POINTS.map((point, index) => {
                        const next =
                            RING_POINTS[(index + 1) % RING_POINTS.length];
                        const segment = trimSegment(point, next, 46);
                        return (
                            <line
                                key={`ring-arrow-${index}`}
                                x1={segment.x1}
                                y1={segment.y1}
                                x2={segment.x2}
                                y2={segment.y2}
                                className={`five-ring-arrow ${kind}`}
                                markerEnd={`url(#five-ring-arrowhead-${kind})`}
                            />
                        );
                    })}
                    <circle
                        cx="220"
                        cy="220"
                        r="62"
                        className={`five-ring-core ${kind}`}
                    />
                    <text
                        x="220"
                        y="214"
                        textAnchor="middle"
                        className="five-ring-core-label"
                    >
                        {title}
                    </text>
                    <text
                        x="220"
                        y="238"
                        textAnchor="middle"
                        className="five-ring-core-sub"
                    >
                        {kind === "generate" ? "资生 · 促进" : "制约 · 克制"}
                    </text>
                </svg>

                <div className="five-ring-slots">
                    {RING_POINTS.map((point, slotIndex) => {
                        const element = placed[slotIndex];
                        const meta = element ? ELEMENT_META[element] : null;
                        const isHinted =
                            hintOpen && !done && slotIndex === nextEmpty;
                        const isDrop = dragOver === slotIndex && !element;
                        const className = [
                            "five-slot",
                            element ? "filled" : "",
                            isHinted ? "hinted" : "",
                            isDrop ? "drop" : "",
                            selected && !element ? "ready" : "",
                        ]
                            .filter(Boolean)
                            .join(" ");
                        const style: CSSProperties = {
                            ...pointStyle(point),
                            ...(meta ? elStyle(meta.color) : {}),
                        };
                        return (
                            <button
                                key={`ring-slot-${slotIndex}`}
                                type="button"
                                className={className}
                                style={style}
                                onClick={() => handleSlotClick(slotIndex)}
                                onDragOver={(event) =>
                                    handleDragOver(event, slotIndex)
                                }
                                onDragLeave={() => handleDragLeave(slotIndex)}
                                onDrop={(event) => handleDrop(event, slotIndex)}
                                disabled={Boolean(element)}
                                aria-label={
                                    meta
                                        ? `第 ${slotIndex + 1} 位${
                                              slotIndex === 0 ? "（起点）" : ""
                                          }，已放置${meta.label}`
                                        : `第 ${slotIndex + 1} 位${
                                              slotIndex === 0 ? "（起点）" : ""
                                          }，空`
                                }
                            >
                                {meta ? (
                                    <>
                                        <span className="five-slot-chip">
                                            <b>{meta.label}</b>
                                            <small>{meta.organ}</small>
                                        </span>
                                        <span
                                            className="five-slot-check"
                                            aria-hidden="true"
                                        >
                                            ✓
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <span
                                            className="five-slot-num"
                                            aria-hidden="true"
                                        >
                                            {slotIndex + 1}
                                        </span>
                                        <small className="five-slot-label">
                                            {slotIndex === 0 ? "起点" : "待排"}
                                        </small>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="five-palette" role="group" aria-label="五行牌">
                {ELEMENTS.map((meta) => {
                    const isUsed = used.has(meta.id);
                    const isSelected = selected === meta.id;
                    const className = [
                        "five-tile",
                        isSelected ? "selected" : "",
                        isUsed ? "used" : "",
                        dragging === meta.id ? "dragging" : "",
                    ]
                        .filter(Boolean)
                        .join(" ");
                    return (
                        <button
                            key={meta.id}
                            type="button"
                            className={className}
                            style={elStyle(meta.color)}
                            draggable={!isUsed && !done}
                            onDragStart={(event) =>
                                handleDragStart(event, meta.id)
                            }
                            onDragEnd={handleDragEnd}
                            onClick={() => pickTile(meta.id)}
                            disabled={isUsed || done}
                            aria-pressed={isSelected}
                            aria-label={`${meta.label}，${meta.nature}，对应${meta.organ}${
                                isUsed ? "，已放置" : ""
                            }`}
                            title={`${meta.label} · ${meta.nature} · ${meta.organ}`}
                        >
                            <b>{meta.label}</b>
                            <small>{isUsed ? "已就位" : meta.organ}</small>
                            {isSelected && (
                                <span
                                    className="five-tile-check"
                                    aria-hidden="true"
                                >
                                    ✓
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <p className="five-stage-help">
                支持拖拽或点选；放错会提示并退回牌堆，可重新放置。
            </p>

            <div
                className={`five-feedback-slot ${
                    feedback ? feedback.status : ""
                }`}
                role="status"
                aria-live="polite"
            >
                {feedback ? (
                    <div className={`five-feedback ${feedback.status}`}>
                        <span className="five-feedback-mark" aria-hidden="true">
                            {feedback.status === "ok"
                                ? "✓"
                                : feedback.status === "bad"
                                  ? "×"
                                  : "i"}
                        </span>
                        <div className="five-feedback-copy">
                            <b>{feedbackTitle}</b>
                            <span>{feedback.text}</span>
                        </div>
                    </div>
                ) : (
                    <span className="five-feedback-idle">{idleText}</span>
                )}
            </div>

            {done && (
                <div className="five-next-row">
                    <button
                        type="button"
                        className="g-btn primary lg"
                        onClick={() => onDone(mistakes)}
                    >
                        {kind === "generate"
                            ? "进入相克环 →"
                            : "开始关系速答 →"}
                    </button>
                </div>
            )}
        </div>
    );
}
