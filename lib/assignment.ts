import type { Agent, AssignmentSummary, Request } from "./types";

export interface AssignmentResult {
  requests: Request[];
  summary: AssignmentSummary;
}

export function runAssignment(agents: Agent[], requests: Request[]): AssignmentResult {
  const remaining = new Map<string, number>();
  for (const agent of agents) {
    remaining.set(agent.id, agent.capacityPoints);
  }
  for (const request of requests) {
    if (request.assignedAgentId !== null) {
      const left = remaining.get(request.assignedAgentId) ?? 0;
      remaining.set(request.assignedAgentId, left - request.effortPoints);
    }
  }

  const updated = requests.map((request) => ({ ...request }));

  const queue = updated
    .filter((request) => request.assignedAgentId === null)
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id)
    );

  const summary: AssignmentSummary = { assignedCount: 0, assigned: [], unassigned: [] };

  for (const request of queue) {
    const skilled = agents.filter((agent) => agent.skills.includes(request.skill));
    if (skilled.length === 0) {
      request.unassignedReason = "no_matching_skill";
      summary.unassigned.push({ requestId: request.id, reason: "no_matching_skill" });
      continue;
    }

    const eligible = skilled.filter(
      (agent) => (remaining.get(agent.id) ?? 0) >= request.effortPoints
    );
    if (eligible.length === 0) {
      request.unassignedReason = "no_capacity";
      summary.unassigned.push({ requestId: request.id, reason: "no_capacity" });
      continue;
    }

    eligible.sort(
      (a, b) =>
        (remaining.get(b.id) ?? 0) - (remaining.get(a.id) ?? 0) ||
        a.id.localeCompare(b.id)
    );
    const winner = eligible[0];

    request.assignedAgentId = winner.id;
    request.unassignedReason = null;
    remaining.set(winner.id, (remaining.get(winner.id) ?? 0) - request.effortPoints);
    summary.assigned.push({ requestId: request.id, agentId: winner.id });
    summary.assignedCount++;
  }

  return { requests: updated, summary };
}