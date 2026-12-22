import type { Agent, Priority, Request, UnassignedReason } from "@/lib/types";

export const PRIORITY_LABELS: Record<Priority, { text: string; color: string }> = {
  1: { text: "P1 · High", color: "bg-red-100 text-red-800" },
  2: { text: "P2 · Medium", color: "bg-amber-100 text-amber-800" },
  3: { text: "P3 · Low", color: "bg-green-100 text-green-800" },
};

export const REASON_LABELS: Record<UnassignedReason, string> = {
  no_matching_skill: "No agent has this skill",
  no_capacity: "Agents with this skill are full",
};

const COLUMNS = ["ID", "Title", "Priority", "Skill", "Effort", "Created", "Assigned to / Reason"];

// "2026-11-10T09:00:00.000Z" -> "2026-11-10 09:00 UTC"
function formatDate(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

// The text for the last column
function assignmentText(request: Request, agents: Agent[]): string {
  if (request.assignedAgentId !== null) {
    const agent = agents.find((a) => a.id === request.assignedAgentId);
    return agent ? `${agent.name} (${agent.id})` : request.assignedAgentId;
  }
  if (request.unassignedReason !== null) {
    return REASON_LABELS[request.unassignedReason];
  }
  return "Waiting – not run yet";
}

function PriorityBadge({ priority }: { priority: Priority }) {
  const { text, color } = PRIORITY_LABELS[priority];
  return (
    <span className={`whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${color}`}>{text}</span>
  );
}

// Assigned requests stand out, waiting ones are grey
function assignmentStyle(request: Request): string {
  return request.assignedAgentId !== null ? "font-medium" : "text-gray-600 dark:text-gray-400";
}

interface RequestListProps {
  requests: Request[];
  agents: Agent[];
}

// Cards on small screens, a table from "lg" (1024px) and up.
// CSS hides one of them, so you only ever see one.
export function RequestTable(props: RequestListProps) {
  return (
    <>
      <Cards {...props} />
      <Table {...props} />
    </>
  );
}

function Cards({ requests, agents }: RequestListProps) {
  return (
    <ul className="space-y-3 lg:hidden">
      {requests.map((request) => (
        <li
          key={request.id}
          className="space-y-2 rounded border border-gray-300 p-4 text-sm dark:border-gray-700"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono">{request.id}</span>
            <PriorityBadge priority={request.priority} />
          </div>
          <p className="text-base font-medium wrap-anywhere">{request.title}</p>
          <p>
            Skill: {request.skill} · Effort: {request.effortPoints}
          </p>
          <p>Created: {formatDate(request.createdAt)}</p>
          <p className={assignmentStyle(request)}>
            {request.assignedAgentId !== null && "Assigned to: "}
            {assignmentText(request, agents)}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Table({ requests, agents }: RequestListProps) {
  return (
    <div className="hidden overflow-x-auto rounded border border-gray-300 lg:block dark:border-gray-700">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-100 dark:bg-gray-800">
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className="whitespace-nowrap px-4 py-2">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.id} className="border-t border-gray-300 dark:border-gray-700">
              <td className="px-4 py-2 font-mono">{request.id}</td>
              <td className="min-w-48 px-4 py-2 wrap-anywhere">{request.title}</td>
              <td className="px-4 py-2">
                <PriorityBadge priority={request.priority} />
              </td>
              <td className="px-4 py-2">{request.skill}</td>
              <td className="px-4 py-2">{request.effortPoints}</td>
              <td className="whitespace-nowrap px-4 py-2">{formatDate(request.createdAt)}</td>
              <td className={`px-4 py-2 ${assignmentStyle(request)}`}>
                {assignmentText(request, agents)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
