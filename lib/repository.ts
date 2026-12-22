import { runAssignment } from "./assignment";
import type { Db } from "./db";
import type { Agent, AssignmentSummary, Priority, Request, Skill, UnassignedReason } from "./types";
import type { CreateRequestInput } from "./validation";

interface AgentRow {
  id: string;
  name: string;
  skills: string; 
  capacity_points: number;
  used_points: number;
}

interface RequestRow {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effort_points: number;
  created_at: string;
  assigned_agent_id: string | null;
  unassigned_reason: UnassignedReason | null;
}

export interface AgentWithUsage extends Agent {
  usedPoints: number;
  remainingPoints: number;
}

export interface RequestFilters {
  priority?: Priority;
  status?: "assigned" | "unassigned";
}

function toRequest(row: RequestRow): Request {
  return {
    id: row.id,
    title: row.title,
    priority: row.priority,
    skill: row.skill,
    effortPoints: row.effort_points,
    createdAt: row.created_at,
    assignedAgentId: row.assigned_agent_id,
    unassignedReason: row.unassigned_reason,
  };
}

export function listAgents(db: Db): AgentWithUsage[] {
  const rows = db
    .prepare(
      `SELECT a.id, a.name, a.skills, a.capacity_points,
              COALESCE(SUM(r.effort_points), 0) AS used_points
       FROM agents a
       LEFT JOIN requests r ON r.assigned_agent_id = a.id
       GROUP BY a.id
       ORDER BY a.id`
    )
    .all() as AgentRow[];

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    skills: JSON.parse(row.skills) as Skill[],
    capacityPoints: row.capacity_points,
    usedPoints: row.used_points,
    remainingPoints: row.capacity_points - row.used_points,
  }));
}

export function listRequests(db: Db, filters: RequestFilters = {}): Request[] {
  const conditions: string[] = [];
  const values: number[] = [];

  if (filters.priority !== undefined) {
    conditions.push("priority = ?");
    values.push(filters.priority);
  }
  if (filters.status === "assigned") {
    conditions.push("assigned_agent_id IS NOT NULL");
  }
  if (filters.status === "unassigned") {
    conditions.push("assigned_agent_id IS NULL");
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM requests ${where} ORDER BY priority, created_at, id`)
    .all(...values) as RequestRow[];

  return rows.map(toRequest);
}

export function createRequest(db: Db, input: CreateRequestInput): Request {
  const create = db.transaction((): Request => {
    const { highest } = db
      .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(id, 2) AS INTEGER)), 0) AS highest FROM requests")
      .get() as { highest: number };

    const request: Request = {
      id: `R${highest + 1}`,
      title: input.title,
      priority: input.priority,
      skill: input.skill,
      effortPoints: input.effortPoints,
      createdAt: new Date().toISOString(),
      assignedAgentId: null,
      unassignedReason: null,
    };

    db.prepare(
      `INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      request.id,
      request.title,
      request.priority,
      request.skill,
      request.effortPoints,
      request.createdAt
    );

    return request;
  });

  return create.immediate();
}

export function runAssignmentAndSave(db: Db): AssignmentSummary {
  const run = db.transaction((): AssignmentSummary => {
    const before = listRequests(db);
    const { requests: after, summary } = runAssignment(listAgents(db), before);

    const update = db.prepare(
      `UPDATE requests
       SET assigned_agent_id = ?, unassigned_reason = ?
       WHERE id = ? AND assigned_agent_id IS NULL`
    );

    after.forEach((request, i) => {
      const changed =
        request.assignedAgentId !== before[i].assignedAgentId ||
        request.unassignedReason !== before[i].unassignedReason;
      if (changed) {
        update.run(request.assignedAgentId, request.unassignedReason, request.id);
      }
    });

    return summary;
  });

  return run.immediate();
}