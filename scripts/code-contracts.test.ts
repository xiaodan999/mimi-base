import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");

function trackedFiles(): string[] {
    const result = spawnSync("git", ["-C", root, "ls-files", "-z"], {
        encoding: "utf8",
    });
    if (result.status !== 0) {
        throw new Error(`git ls-files failed: ${result.stderr}`);
    }
    return result.stdout
        .split("\0")
        .filter(Boolean)
        .filter((file) => existsSync(path.join(root, file)));
}

function read(relative: string): string {
    return readFileSync(path.join(root, relative), "utf8");
}

function importsOf(source: string): string[] {
    return [...source.matchAll(/(?:from\s+|import\()\s*["']([^"']+)["']/g)].map(
        (match) => match[1],
    );
}

/** Drop comments so a rule about a call site is not tripped by prose. */
function withoutComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function readCode(relative: string): string {
    return withoutComments(read(relative));
}

const tracked = trackedFiles();
const source = tracked.filter(
    (file) =>
        /\.(ts|tsx|js|jsx)$/.test(file) &&
        !/\.test\.[tj]sx?$/.test(file) &&
        file !== "app/routeTree.gen.ts",
);
const appAndLib = source.filter(
    (file) => file.startsWith("app/") || file.startsWith("lib/"),
);

function violations(needle: RegExp, allowed: string[] = []): string[] {
    return source
        .filter(
            (file) => !allowed.includes(file) && needle.test(readCode(file)),
        )
        .map((file) => `${file}: ${needle}`);
}

describe("code contracts", () => {
    test("one PocketBase client, owned by lib/pb.ts", () => {
        expect(
            violations(/new PocketBase\(/, [
                "lib/pb.ts",
                "scripts/pb-hooks-test.ts",
            ]),
        ).toEqual([]);
    });

    test("protected files go through the token helpers", () => {
        expect(violations(/pb\.files\.getURL/, ["lib/pb.ts"])).toEqual([]);
    });

    test("PocketBase filters stay parameterized", () => {
        expect(violations(/pb\.filter\(\s*[`"][^`"]*\$\{/)).toEqual([]);
    });

    test("the single client keeps auto-cancellation off", () => {
        expect(read("lib/pb.ts")).toContain("pb.autoCancellation(false)");
    });

    test("no blocking browser confirms or CSS modules", () => {
        expect(violations(/window\.confirm/)).toEqual([]);
        expect(violations(/\.module\.css/)).toEqual([]);
    });

    test("no second formatter, linter or Tailwind config", () => {
        expect(
            tracked.filter(
                (file) =>
                    /(^|\/)(tailwind|postcss|prettier|eslint|biome)\.config\./i.test(
                        file,
                    ) || /(^|\/)biome\.jsonc?$/i.test(file),
            ),
        ).toEqual([]);
        expect(
            tracked.filter((file) =>
                /(^|\/)\.(eslintrc|prettierrc|eslintignore|prettierignore)/i.test(
                    file,
                ),
            ),
        ).toEqual([]);

        const pkg = JSON.parse(read("package.json")) as {
            scripts: Record<string, string>;
            dependencies: Record<string, string>;
            devDependencies: Record<string, string>;
        };
        const deps = Object.keys({
            ...pkg.dependencies,
            ...pkg.devDependencies,
        });
        expect(deps).not.toContain("prettier");
        expect(deps).not.toContain("eslint");
        expect(deps).not.toContain("@biomejs/biome");
        expect(deps).not.toContain("tailwindcss-animate");
        expect(Object.values(pkg.scripts).join(" ")).not.toMatch(
            /\b(prettier|eslint|biome)\b/,
        );
    });

    test("the shadcn fork keeps its customizations", () => {
        const dialog = read("components/ui/dialog.tsx");
        expect(dialog).toContain("useBackDismiss");
        expect(dialog).toContain("overlayClassName");
        expect(dialog).toContain("mobileSheet");

        expect(read("components/ui/sheet.tsx")).toContain("useBackDismiss");
        const drawer = read("components/ui/drawer.tsx");
        expect(drawer).toContain("useBackDismiss");
        expect(drawer).toContain("repositionInputs = false");
        expect(read("components/ui/sonner.tsx")).toContain("useTheme");
        expect(read("components/ui/form.tsx")).toContain("[&>*+*]:mt-2");

        const meta = JSON.parse(read("components.json")) as {
            "x-mimi-fork": { forked: string[] };
        };
        expect(meta["x-mimi-fork"].forked.sort()).toEqual([
            "dialog.tsx",
            "drawer.tsx",
            "form.tsx",
            "sheet.tsx",
            "sonner.tsx",
        ]);
    });

    test("runtime-neutral contracts do not pull in React or app code", () => {
        const hits = tracked
            .filter((file) => file.startsWith("lib/contracts/"))
            .flatMap((file) =>
                importsOf(read(file))
                    .filter(
                        (specifier) =>
                            specifier === "react" ||
                            specifier === "react-dom" ||
                            specifier.startsWith("@/app/") ||
                            specifier.startsWith("@/components/"),
                    )
                    .map((specifier) => `${file}: ${specifier}`),
            );
        expect(hits).toEqual([]);
    });

    test("app/ai does not import feature domains", () => {
        const feature = (specifier: string) =>
            /^@\/app\/(chat|ledger|feed|home|report|profile|study|dinner|feedback)\//.test(
                specifier,
            ) && specifier !== "@/app/study/ai-tokens.css";

        const hits = source
            .filter((file) => file.startsWith("app/ai/"))
            .flatMap((file) =>
                importsOf(read(file))
                    .filter(feature)
                    .map((specifier) => `${file}: ${specifier}`),
            );
        expect(hits).toEqual([]);
    });

    test("feed mutations only invalidate the whole feed on create/update/delete", () => {
        const data = readCode("app/feed/data.ts");
        const allowed = new Set([
            "useCreatePostMutation",
            "useNewPostMutation",
            "useUpdatePostMutation",
            "useDeletePostMutation",
        ]);
        const offenders = data
            .split("export function ")
            .filter((block) => block.includes("qk.posts.all"))
            .map((block) => block.slice(0, block.indexOf("(")))
            .filter((name) => !allowed.has(name));
        expect(offenders).toEqual([]);
        expect(data).toContain("qk.posts.all");
    });

    test("realtime patches counters instead of refetching the feed", () => {
        const realtime = readCode("app/feed/realtime.ts");
        expect(realtime).not.toMatch(
            /invalidateQueries\([\s\S]{0,120}qk\.posts\.all/,
        );
        expect(realtime).toContain("setQueriesData");
    });

    test("query keys are declared in lib/query-keys.ts", () => {
        expect(
            appAndLib
                .filter(
                    (file) =>
                        file !== "lib/query-keys.ts" &&
                        /queryKey:\s*\[/.test(readCode(file)),
                )
                .map((file) => `${file}: literal queryKey`),
        ).toEqual([]);
    });

    test("the client never writes denormalized counters", () => {
        expect(
            appAndLib
                .filter((file) =>
                    /(?:append\("(?:like_count|comment_count)"|\.(?:like_count|comment_count)\s*(?:=|\+=|-=))/.test(
                        readCode(file),
                    ),
                )
                .map((file) => `${file}: counter write`),
        ).toEqual([]);
    });
});
