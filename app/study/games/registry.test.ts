import { describe, expect, test } from "bun:test";

import {
    gameForCard,
    gameForModule,
    GAMES,
    gamesForSubject,
    getGame,
} from "./registry";

describe("game registry subject scoping", () => {
    test("splits nursing and TCM catalogs without overlap", () => {
        const nursing = gamesForSubject("nursing-qc").map((game) => game.id);
        const tcm = gamesForSubject("tcm-nursing").map((game) => game.id);

        expect(nursing).toContain("ward-hazard");
        expect(nursing).toContain("shift");
        expect(tcm).toEqual([
            "tcm-anatomy",
            "tcm-zangfu",
            "tcm-five",
            "tcm-syndrome",
            "tcm-techniques",
        ]);
        expect(nursing.filter((id) => tcm.includes(id))).toEqual([]);
        expect(nursing.length + tcm.length).toBe(GAMES.length);
    });

    test("lookups respect the subject filter", () => {
        expect(getGame("tcm-five")?.id).toBe("tcm-five");
        expect(getGame("tcm-five", "tcm-nursing")?.id).toBe("tcm-five");
        expect(getGame("tcm-five", "nursing-qc")).toBeUndefined();
        expect(getGame("shift", "tcm-nursing")).toBeUndefined();
    });

    test("card and module recommendations stay inside the subject", () => {
        expect(gameForCard("tcm-bc07", "tcm-nursing")?.id).toBe("tcm-five");
        expect(gameForCard("tcm-bc07", "nursing-qc")).toBeUndefined();
        expect(gameForCard("tcm-c55", "tcm-nursing")?.id).toBe(
            "tcm-techniques",
        );
        expect(gameForCard("tcm-c55", "nursing-qc")).toBeUndefined();
        expect(gameForModule("tcm-m3", "tcm-nursing")?.id).toBe("tcm-five");
        expect(gameForModule("tcm-m3", "nursing-qc")).toBeUndefined();
        expect(gameForModule("tcm-m12", "tcm-nursing")?.id).toBe(
            "tcm-techniques",
        );
        expect(gameForModule("m1", "nursing-qc")?.id).toBe("ward-hazard");
    });
});
