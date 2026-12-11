import { describe, expect, test } from "bun:test";

import { check } from "./check-commits";

describe("commit messages", () => {
    test("accepts a conventional subject and two body lines", () => {
        expect(
            check(
                "fix(feed): keep the like count honest\n\nDerive the delta from the cache.\nClamp at zero.\n\nCloses #84",
            ),
        ).toEqual([]);
    });

    test("ignores a merge commit", () => {
        expect(check("Merge branch 'topic' into master")).toEqual([]);
    });

    test("rejects a free-form subject", () => {
        expect(check("updated some files")).toHaveLength(1);
    });

    test("rejects an over-long subject", () => {
        const subject = `fix: ${"x".repeat(80)}`;
        expect(check(subject)[0]).toContain("max 72");
    });

    test("rejects more than two body lines, trailers excluded", () => {
        expect(check("fix: short\n\none\ntwo\nthree\n\nCloses #1")).toEqual([
            "body has 3 non-trailer lines (max 2)",
        ]);
    });

    test("rejects a Windows newline body over the limit", () => {
        expect(check("fix: short\r\n\r\none\r\ntwo\r\nthree")).toHaveLength(1);
    });
});
