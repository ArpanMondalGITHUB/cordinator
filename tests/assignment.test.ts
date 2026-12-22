import { Agent, Request } from "@/lib/types";
import { describe, expect, it } from "vitest";
import seed from "@/data/seed.json";
import { runAssignment } from "@/lib/assignment";

function loadSeed(): { agents: Agent[]; requests: Request[] } {
    return {
        agents: seed.agents as Agent[],
        requests: seed.requests.map((r) => ({
            ...r,
            priority: r.priority as Request["priority"],
            skill: r.skill as Request["skill"],
            assignedAgentId: null,
            unassignedReason: null,
        })),
    };
}

describe("runAssignment", () => {
    it("records no_matching_skill when no agent has the skill", () => {
        const agents: Agent[] = [{ "id": "A1", "name": "Anika", "skills": ["api", "ui"], "capacityPoints": 10 },];
        const requests: Request[] = [
            {
                id: "R1",
                title: "Security review",
                priority: 1,
                skill: "security",
                effortPoints: 1,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,   
                unassignedReason: null,
            }
        ];

        const result = runAssignment(agents, requests);

        expect(result.requests[0].assignedAgentId).toBeNull();
        expect(result.requests[0].unassignedReason).toBe("no_matching_skill");
        expect(result.summary.assignedCount).toBe(0);
        expect(result.summary.unassigned).toEqual([
            {  requestId: "R1", reason: "no_matching_skill" }
        ]);
    });

    it("records no_capacity when matching agents do not have enough room", () => {
        const agents: Agent[] = [
        { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 2 },
        { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 1 },
        { id: "A3", name: "Mira", skills: ["ui", "data"], capacityPoints: 10 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "API retry handling",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        expect(result.requests[0].assignedAgentId).toBeNull();
        expect(result.requests[0].unassignedReason).toBe("no_capacity");

        expect(result.summary.assignedCount).toBe(0);
        expect(result.summary.unassigned).toEqual([
        { requestId: "R1", reason: "no_capacity" },
        ]);
    });

    it("pick the agent with the most capacity left after assignment", () => {
        const agents: Agent[] = [
            { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 4 },
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "API retry handling",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        expect(result.requests[0].assignedAgentId).toBe("A2");
        expect(result.requests[0].unassignedReason).toBeNull();

        expect(result.summary.assignedCount).toBe(1);
        expect(result.summary.assigned).toEqual([
        { requestId: "R1", agentId: "A2" },
        ]);
        expect(result.summary.unassigned).toEqual([]);
    });

    it("pick the lowest agent id agent when have same capacity", () => {
        
        const agents: Agent[] = [
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
            { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "API retry handling",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        expect(result.requests[0].assignedAgentId).toBe("A1");
        expect(result.requests[0].unassignedReason).toBeNull();

        expect(result.summary.assignedCount).toBe(1);
        expect(result.summary.assigned).toEqual([
        { requestId: "R1", agentId: "A1" },
        ]);
        expect(result.summary.unassigned).toEqual([]);
    });

    it("processes the higher priority request first", () => {
        
        const agents: Agent[] = [
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "older but less urgent",
                priority: 2,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
            {
                id: "R2",
                title: "newer but more urgent",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T10:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        const r1 = result.requests.find((r: Request) => r.id === "R1");
        const r2 = result.requests.find((r: Request) => r.id === "R2");

        expect(r2?.assignedAgentId).toBe("A2");
        expect(r2?.unassignedReason).toBeNull();

        expect(r1?.assignedAgentId).toBeNull();
        expect(r1?.unassignedReason).toBe("no_capacity");

        expect(result.summary.assignedCount).toBe(1);
    });

    it("processes the older request first when priority is the same", () => {
        const agents: Agent[] = [
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "newer request",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T10:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
            {
                id: "R2",
                title: "older request",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        const r1 = result.requests.find((r: Request) => r.id === "R1");
        const r2 = result.requests.find((r: Request) => r.id === "R2");

        expect(r2?.assignedAgentId).toBe("A2");
        expect(r2?.unassignedReason).toBeNull();

        expect(r1?.assignedAgentId).toBeNull();
        expect(r1?.unassignedReason).toBe("no_capacity");

        expect(result.summary.assignedCount).toBe(1);
    });

    it("processes the lowest request ID first when priority and createdAt are the same", () => {
        const agents: Agent[] = [
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R2",
                title: "second request",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
            {
                id: "R1",
                title: "first request",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        const r1 = result.requests.find((r: Request) => r.id === "R1");
        const r2 = result.requests.find((r: Request) => r.id === "R2");

        expect(r1?.assignedAgentId).toBe("A2");
        expect(r1?.unassignedReason).toBeNull();

        expect(r2?.assignedAgentId).toBeNull();
        expect(r2?.unassignedReason).toBe("no_capacity");

        expect(result.summary.assignedCount).toBe(1);
    });

    it("uses up capacity across requests with different skills", () => {
        const agents: Agent[] = [
            { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 4 },
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "data work",
                priority: 1,
                skill: "data",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
            {
                id: "R2",
                title: "api work",
                priority: 2,
                skill: "api",
                effortPoints: 2,
                createdAt: "2026-11-10T09:10:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        expect(result.summary.assigned).toEqual([
            { requestId: "R1", agentId: "A2" },
            { requestId: "R2", agentId: "A1" },
        ]);
        expect(result.summary.unassigned).toEqual([]);
    });

    it("never changes an existing assignment and counts its effort", () => {
        const agents: Agent[] = [
            { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 4 },
            { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "already assigned",
                priority: 3,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: "A1",
                unassignedReason: null,
            },
            {
                id: "R2",
                title: "new ui work",
                priority: 1,
                skill: "ui",
                effortPoints: 2,
                createdAt: "2026-11-10T09:10:00Z",
                assignedAgentId: null,
                unassignedReason: null,
            },
        ];

        const result = runAssignment(agents, requests);

        const r1 = result.requests.find((r: Request) => r.id === "R1");
        const r2 = result.requests.find((r: Request) => r.id === "R2");

        expect(r1).toEqual(requests[0]);

        expect(r2?.assignedAgentId).toBeNull();
        expect(r2?.unassignedReason).toBe("no_capacity");

        expect(result.summary.assignedCount).toBe(0);
        expect(result.summary.assigned).toEqual([]);
    });

    it("assigns a no_capacity request on a later run when there is room", () => {
        const agents: Agent[] = [
            { id: "A1", name: "Anika", skills: ["api", "ui"], capacityPoints: 5 },
        ];

        const requests: Request[] = [
            {
                id: "R1",
                title: "failed last time",
                priority: 1,
                skill: "api",
                effortPoints: 3,
                createdAt: "2026-11-10T09:00:00Z",
                assignedAgentId: null,
                unassignedReason: "no_capacity", 
            },
        ];

        const result = runAssignment(agents, requests);

        expect(result.requests[0].assignedAgentId).toBe("A1");
        expect(result.requests[0].unassignedReason).toBeNull();
        expect(result.summary.assignedCount).toBe(1);
    });

    it("assigns the seed data exactly as worked out in the plan", () => {
        const { agents, requests } = loadSeed();

        const { summary } = runAssignment(agents, requests);

        expect(summary.assignedCount).toBe(6);
        expect(summary.assigned).toEqual([
            { requestId: "R101", agentId: "A2" },
            { requestId: "R103", agentId: "A3" },
            { requestId: "R102", agentId: "A1" },
            { requestId: "R107", agentId: "A1" },
            { requestId: "R104", agentId: "A2" },
            { requestId: "R109", agentId: "A2" }, 
        ]);
        expect(summary.unassigned).toEqual([
            { requestId: "R105", reason: "no_matching_skill" },
            { requestId: "R106", reason: "no_capacity" },
            { requestId: "R108", reason: "no_capacity" },
        ]);
    });

    it("changes nothing on a second run without new requests", () => {
        const { agents, requests } = loadSeed();

        const first = runAssignment(agents, requests);
        const second = runAssignment(agents, first.requests);

        expect(second.requests).toEqual(first.requests);
        expect(second.summary.assignedCount).toBe(0);
        expect(second.summary.assigned).toEqual([]);
        expect(second.summary.unassigned).toEqual(first.summary.unassigned);
    });
});
