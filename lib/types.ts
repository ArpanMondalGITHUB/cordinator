export const SKILLS = ["api", "ui", "data", "security"] as const;
export type Skill = (typeof SKILLS)[number];

export const PRIORITIES = [1, 2, 3] as const;
export type Priority = (typeof PRIORITIES)[number];

export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

export interface Request {
    id: string;
    title: string;
    priority: Priority;
    skill: Skill;
    effortPoints: number;
    createdAt: string;
    assignedAgentId: string | null;
    unassignedReason: UnassignedReason | null;
}

export interface AssignmentSummary {
    assignedCount: number;
    assigned: {requestId: string, agentId: string}[];
    unassigned: {requestId: string, reason: UnassignedReason}[]
}