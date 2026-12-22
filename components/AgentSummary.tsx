import type { AgentWithUsage } from "@/lib/repository";

export function AgentSummary({ agents }: { agents: AgentWithUsage[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Agents</h2>

      <ul className="grid gap-3 sm:grid-cols-3">
        {agents.map((agent) => (
          <li key={agent.id} className="rounded border border-gray-300 p-4 dark:border-gray-700">
            <p className="font-medium">
              {agent.name} ({agent.id})
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Skills: {agent.skills.join(", ")}
            </p>
            <p className="text-sm">
              {agent.usedPoints} / {agent.capacityPoints} points used
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
