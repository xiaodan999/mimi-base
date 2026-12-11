/**
 * Commit message gate. `CONTRIBUTING.md` asks for a conventional subject and
 * at most two short body lines; this makes the rule deterministic.
 *
 * Usage:
 *   bun scripts/check-commits.ts --last
 *   bun scripts/check-commits.ts --file .git/COMMIT_EDITMSG
 */

import { readFileSync } from "node:fs";

const SUBJECT =
    /^(feat|fix|chore|docs|refactor|test|perf|build|ci|revert)(\([a-z0-9./-]+\))?!?: .+/;
const TRAILER = /^(Closes|Fixes|Refs) #\d+$/;
const MAX_SUBJECT = 72;
const MAX_BODY_LINES = 2;

function messageFromArgs(args: string[]): string {
    const fileIndex = args.indexOf("--file");
    if (fileIndex !== -1) {
        const file = args[fileIndex + 1];
        if (!file) throw new Error("--file needs a path");
        return readFileSync(file, "utf8");
    }

    const result = Bun.spawnSync(["git", "log", "-1", "--format=%B"], {
        stdout: "pipe",
        stderr: "pipe",
    });
    if (result.exitCode !== 0) {
        throw new Error(result.stderr.toString() || "git log failed");
    }
    return result.stdout.toString();
}

export function check(message: string): string[] {
    const lines = message.replace(/\r\n/g, "\n").trim().split("\n");
    const subject = lines[0]?.trim() ?? "";

    // Merge commits are out of scope; master is fast-forward only, but a
    // temporary local merge should not block an unrelated commit.
    if (subject.startsWith("Merge ")) return [];

    const errors: string[] = [];
    if (subject.length > MAX_SUBJECT) {
        errors.push(`subject is ${subject.length} chars (max ${MAX_SUBJECT})`);
    }
    if (!SUBJECT.test(subject)) {
        errors.push(
            "subject must be `type(scope): imperative summary` (feat/fix/chore/docs/refactor/test/perf/build/ci/revert)",
        );
    }

    const body = lines
        .slice(1)
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !TRAILER.test(line));
    if (body.length > MAX_BODY_LINES) {
        errors.push(
            `body has ${body.length} non-trailer lines (max ${MAX_BODY_LINES})`,
        );
    }
    return errors;
}

if (import.meta.main) {
    try {
        const errors = check(messageFromArgs(process.argv.slice(2)));
        if (errors.length > 0) {
            console.error("commit message:");
            for (const error of errors) console.error(`  - ${error}`);
            process.exitCode = 1;
        }
    } catch (error) {
        console.error(
            `commit message check failed: ${
                error instanceof Error ? error.message : String(error)
            }`,
        );
        process.exitCode = 1;
    }
}
