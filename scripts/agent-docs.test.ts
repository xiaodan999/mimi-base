import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");

function trackedFiles(): string[] {
    // Include untracked files (but not ignored ones) so a new doc or plan
    // folder fails before it is committed, not after.
    const result = spawnSync(
        "git",
        [
            "-C",
            root,
            "ls-files",
            "-z",
            "--cached",
            "--others",
            "--exclude-standard",
        ],
        { encoding: "utf8" },
    );
    if (result.status !== 0) {
        throw new Error(`git ls-files failed: ${result.stderr}`);
    }
    return result.stdout.split("\0").filter(Boolean);
}

function read(relative: string): string {
    return readFileSync(path.join(root, relative), "utf8");
}

/**
 * The only markdown this repo keeps. A doc earns a place only when it is
 * linked from AGENTS.md and holds context that cannot live in code, a test or
 * `docker/README.md` (which owns the host runbook).
 *
 * Plans, archives, PR screenshots and changelogs are blocked on purpose: git
 * history is the archive, and a per-change summary goes stale in the tree.
 */
const ALLOWED_DOCS = new Set([
    "AGENTS.md",
    "README.md",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "docker/README.md",
]);

/** Directories whose contents are history, not current instructions. */
const HISTORICAL_DIRS =
    /(^|\/)(plans?|archives?|adrs?|rfcs?|screenshots?|drafts?)\//i;
const HISTORICAL_NAMES = /(^|\/)[^/]+\.(plan|draft|archive)\.md$/i;

const tracked = trackedFiles();
const markdown = tracked.filter((file) => /\.(md|mdx|mdc)$/i.test(file));

describe("agent docs", () => {
    test("keeps only linked, current docs", () => {
        expect([...markdown].sort()).toEqual([...ALLOWED_DOCS].sort());
    });

    test("blocks tracked plan, archive and screenshot folders", () => {
        expect(
            tracked.filter(
                (file) =>
                    HISTORICAL_DIRS.test(file) || HISTORICAL_NAMES.test(file),
            ),
        ).toEqual([]);
    });

    test("AGENTS.md is a router, not a handbook", () => {
        const agents = read("AGENTS.md");
        expect(agents.split("\n").length).toBeLessThanOrEqual(200);
        expect(Buffer.byteLength(agents)).toBeLessThanOrEqual(14_000);
    });

    test("AGENTS.md links every surviving doc", () => {
        const agents = read("AGENTS.md");
        for (const doc of ALLOWED_DOCS) {
            if (doc === "AGENTS.md") continue;
            expect(agents).toContain(doc);
        }
    });

    test("AGENTS.md links resolve to tracked files", () => {
        const agents = read("AGENTS.md");
        const links = [...agents.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map(
            (match) => match[1],
        );
        const broken = links.filter(
            (link) =>
                !/^[a-z]+:/i.test(link) &&
                !link.startsWith("#") &&
                !tracked.includes(link.replace(/^\.\//, "")),
        );
        expect(broken).toEqual([]);
    });

    test("the router keeps the high-trigger vocabulary", () => {
        const agents = read("AGENTS.md");
        for (const needle of [
            "e.next()",
            "pb.filter(",
            "getFileUrl",
            "useBackDismiss",
            "qk.posts.all",
            "run-store.ts",
            "ownership.pb.js",
            "DEV_BUILD",
            "VITE_POCKETBASE_URL",
            "code-contracts.test.ts",
            "agent-docs.test.ts",
        ]) {
            expect(agents).toContain(needle);
        }
    });

    test("no instruction to grow a plan file or changelog", () => {
        for (const file of ["AGENTS.md", "CONTRIBUTING.md"]) {
            const text = read(file);
            const hits = [
                "CHANGELOG.md",
                "docs/plans",
                "plans/",
                "archives/",
            ].filter((needle) => text.includes(needle));
            expect(hits).toEqual([]);
            expect(text).not.toMatch(/append .{0,24}(summary|changelog)/i);
        }
    });
});
