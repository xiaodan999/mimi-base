import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { lazy, type ReactNode, Suspense } from "react";

import { useStudy } from "@/app/study/components/StudyContext";
import { getGame, isGameUnlocked } from "@/app/study/games/registry";
import { EmptyState } from "@/components/EmptyState";

// 每个板块、每个实战都是独立 chunk；games.css 也由这些 lazy chunk 自带，
// 不再被 section 路由静态拖进来（打开知识卡 / 刷题时不会下载 1743 行游戏样式）。
const CardsSection = lazy(() => import("@/app/study/components/CardsSection"));
const ExamSection = lazy(() => import("@/app/study/components/ExamSection"));
const FlashcardsSection = lazy(
    () => import("@/app/study/components/FlashcardsSection"),
);
const MemoSection = lazy(() => import("@/app/study/components/MemoSection"));
const PlanSection = lazy(() => import("@/app/study/components/PlanSection"));
const QuizSection = lazy(() => import("@/app/study/components/QuizSection"));
const TermsSection = lazy(() => import("@/app/study/components/TermsSection"));
const WrongSection = lazy(() => import("@/app/study/components/WrongSection"));
const TcmRevisionSection = lazy(
    () => import("@/app/study/components/TcmRevisionSection"),
);
const TcmVisualCenter = lazy(
    () => import("@/app/study/components/visuals/TcmVisualCenter"),
);
const GameHub = lazy(() => import("@/app/study/games/GameHub"));
const WardHazardGame = lazy(
    () => import("@/app/study/games/ward/WardHazardGame"),
);
const BloodRoomGame = lazy(
    () => import("@/app/study/games/blood/BloodRoomGame"),
);
const DefibGame = lazy(() => import("@/app/study/games/defib/DefibGame"));
const SkinGame = lazy(() => import("@/app/study/games/skin/SkinGame"));
const ShiftGame = lazy(() => import("@/app/study/games/shift/ShiftGame"));
const TcmAnatomyGame = lazy(
    () => import("@/app/study/games/tcm/anatomy/TcmAnatomyGame"),
);
const TcmFiveElementsGame = lazy(
    () => import("@/app/study/games/tcm/five/FiveElementsGame"),
);
const TcmSyndromeGame = lazy(
    () => import("@/app/study/games/tcm/syndrome/SyndromeGame"),
);
const TcmTechniqueGame = lazy(
    () => import("@/app/study/games/tcm/techniques/TechniqueExplorerGame"),
);

export const Route = createFileRoute(
    "/_protected/_main/study/$subjectId/$section",
)({
    validateSearch: (
        search: Record<string, unknown>,
    ): { m?: string; quick?: number; game?: string; card?: string } => ({
        m: typeof search.m === "string" ? search.m : undefined,
        quick: search.quick === 1 || search.quick === "1" ? 1 : undefined,
        game: typeof search.game === "string" ? search.game : undefined,
        card: typeof search.card === "string" ? search.card : undefined,
    }),
    component: Section,
});

function SectionLoading() {
    return (
        <div className="flex flex-col items-center gap-2 px-6 py-16 text-center text-muted-foreground">
            <Loader2
                className="size-6 animate-spin text-primary"
                aria-hidden="true"
            />
            <b className="text-sm font-bold">正在加载…</b>
            <span className="text-xs">第一次进入会多花一点点时间</span>
        </div>
    );
}

function BossLocked() {
    const { subject } = useStudy();
    return (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <div className="text-4xl">🌙</div>
            <b className="text-sm font-extrabold">20:00 夜班还没开放</b>
            <span className="text-xs text-muted-foreground">
                先拿到「夜巡 2 星 + 输血密室 2 星」，综合病例才会解锁。
            </span>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "games" }}
                    search={{ game: "ward-hazard" }}
                    className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                >
                    去夜巡
                </Link>
                <Link
                    to="/study/$subjectId/$section"
                    params={{ subjectId: subject.id, section: "games" }}
                    search={{ game: "blood-room" }}
                    className="rounded-xl border border-border px-4 py-2 text-sm font-bold"
                >
                    去输血密室
                </Link>
            </div>
        </div>
    );
}

function Section() {
    const { section } = Route.useParams();
    const { m, quick, game, card } = Route.useSearch();
    const { subject, progress } = useStudy();

    let content: ReactNode;
    switch (section) {
        case "cards":
            content = <CardsSection moduleId={m} focusCard={card} />;
            break;
        case "quiz":
            content = <QuizSection quick={Boolean(quick)} />;
            break;
        case "games":
            if (game === "tcm-anatomy") {
                content = <TcmAnatomyGame mode="meridian" />;
            } else if (game === "tcm-zangfu") {
                content = <TcmAnatomyGame mode="zangfu" />;
            } else if (game === "tcm-five") {
                content = <TcmFiveElementsGame />;
            } else if (game === "tcm-syndrome") {
                content = <TcmSyndromeGame />;
            } else if (game === "tcm-techniques") {
                content = <TcmTechniqueGame />;
            } else if (game === "ward-hazard") {
                content = <WardHazardGame />;
            } else if (game === "blood-room") {
                content = <BloodRoomGame />;
            } else if (game === "defib") {
                content = <DefibGame />;
            } else if (game === "skin") {
                content = <SkinGame />;
            } else if (game === "shift") {
                const boss = getGame("shift");
                content =
                    boss && !isGameUnlocked(boss, progress) ? (
                        <BossLocked />
                    ) : (
                        <ShiftGame />
                    );
            } else {
                content = <GameHub />;
            }
            break;
        case "exam":
            content = <ExamSection />;
            break;
        case "terms":
            content = <TermsSection />;
            break;
        case "wrong":
            content = <WrongSection />;
            break;
        case "memo":
            content =
                subject.id === "tcm-nursing" ? (
                    <TcmRevisionSection />
                ) : (
                    <MemoSection />
                );
            break;
        case "visual":
            content = subject.features?.includes("visual") ? (
                <TcmVisualCenter />
            ) : (
                <EmptyState
                    bare
                    className="px-6 py-12"
                    description="这个科目没有配置视觉学习中心"
                    icon={
                        <span
                            aria-hidden="true"
                            className="text-2xl leading-none"
                        >
                            🎨
                        </span>
                    }
                    title={
                        <span className="text-[15px] font-extrabold">
                            暂无视觉演示
                        </span>
                    }
                />
            );
            break;
        case "flashcards":
            content = <FlashcardsSection />;
            break;
        case "plan":
            content = <PlanSection />;
            break;
        default:
            content = (
                <EmptyState
                    bare
                    className="px-6 py-12"
                    description="回到首页看看别的吧"
                    icon={
                        <span
                            aria-hidden="true"
                            className="text-2xl leading-none"
                        >
                            🚧
                        </span>
                    }
                    title={
                        <span className="text-[15px] font-extrabold">
                            这个板块还在施工
                        </span>
                    }
                />
            );
    }

    return <Suspense fallback={<SectionLoading />}>{content}</Suspense>;
}
