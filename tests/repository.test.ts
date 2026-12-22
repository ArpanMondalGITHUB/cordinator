import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDb, seedIfEmpty, type Db } from "@/lib/db";
import {
    createRequest,
    listAgents,
    listRequests,
    runAssignmentAndSave,
} from "@/lib/repository";
import type { CreateRequestInput } from "@/lib/validation";

const newRequest: CreateRequestInput = {
    title: "Fix login",
    priority: 1,
    skill: "ui",
    effortPoints: 2,
};

let folder: string;
let db: Db;

function start(): Db {
    const opened = openDb(path.join(folder, "test.db"));
    seedIfEmpty(opened);
    return opened;
}

function restart(): void {
    db.close();
    db = start();
}

beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "quickops-test-"));
    db = start();
});

afterEach(() => {
    db.close();
    fs.rmSync(folder, { recursive: true, force: true });
});

describe("saving data", () => {
    it("does not load the seed data again after a restart", () => {
        restart();

        expect(listAgents(db)).toHaveLength(3);
        expect(listRequests(db)).toHaveLength(9);
    });

    it("keeps new requests and assignments after a restart", () => {
        const created = createRequest(db, newRequest);
        runAssignmentAndSave(db);
        const before = listRequests(db);

        restart();

        const after = listRequests(db);
        expect(after).toEqual(before);
        expect(after).toHaveLength(10);
        expect(after.find((r) => r.id === created.id)?.title).toBe("Fix login");
        expect(after.find((r) => r.id === "R101")?.assignedAgentId).toBe("A2");
        expect(after.find((r) => r.id === "R105")?.unassignedReason).toBe("no_matching_skill");
    });
});

describe("createRequest", () => {
    it("saves the request with a server-made ID and createdAt", () => {
        const created = createRequest(db, newRequest);

        expect(created).toEqual({
            ...newRequest,
            id: "R110",
            createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
            assignedAgentId: null,
            unassignedReason: null,
        });
        // The saved row is the same as what was returned
        expect(listRequests(db).find((r) => r.id === "R110")).toEqual(created);
    });

    it("gives every new request the next ID, also after a restart", () => {
        expect(createRequest(db, newRequest).id).toBe("R110");
        expect(createRequest(db, newRequest).id).toBe("R111");

        restart();

        expect(createRequest(db, newRequest).id).toBe("R112");
    });
});

describe("runAssignmentAndSave", () => {
    it("saves the assignments and updates each agent's points", () => {
        const summary = runAssignmentAndSave(db);

        expect(summary.assignedCount).toBe(6);
        expect(
            listAgents(db).map((a) => ({
                id: a.id,
                used: a.usedPoints,
                remaining: a.remainingPoints,
            }))
        ).toEqual([
            { id: "A1", used: 4, remaining: 0 },
            { id: "A2", used: 5, remaining: 0 },
            { id: "A3", used: 2, remaining: 1 },
        ]);
    });

    it("changes nothing on a second run", () => {
        const first = runAssignmentAndSave(db);
        const before = listRequests(db);

        const second = runAssignmentAndSave(db);

        expect(second.assignedCount).toBe(0);
        expect(second.unassigned).toEqual(first.unassigned);
        expect(listRequests(db)).toEqual(before);
    });

    it("keeps old assignments when a new urgent request is added", () => {
        runAssignmentAndSave(db);
        const before = listRequests(db, { status: "assigned" });

        const created = createRequest(db, newRequest);
        const summary = runAssignmentAndSave(db);

        expect(summary.assignedCount).toBe(0);
        expect(summary.unassigned).toContainEqual({ requestId: created.id, reason: "no_capacity" });
        expect(listRequests(db, { status: "assigned" })).toEqual(before);
    });
});

describe("listRequests filters", () => {
    function ids(filters?: Parameters<typeof listRequests>[1]): string[] {
        return listRequests(db, filters).map((r) => r.id);
    }

    beforeEach(() => {
        runAssignmentAndSave(db);
    });

    it("returns everything in queue order without filters", () => {
        expect(ids()).toEqual([
            "R101", "R103", "R105", 
            "R102", "R106", "R107", "R108", 
            "R104", "R109", 
        ]);
    });

    it("filters by priority", () => {
        expect(ids({ priority: 1 })).toEqual(["R101", "R103", "R105"]);
    });

    it("filters by assigned and unassigned", () => {
        expect(ids({ status: "assigned" })).toEqual(["R101", "R103", "R102", "R107", "R104", "R109"]);
        expect(ids({ status: "unassigned" })).toEqual(["R105", "R106", "R108"]);
    });

    it("uses both filters together", () => {
        expect(ids({ priority: 2, status: "unassigned" })).toEqual(["R106", "R108"]);
    });
});
