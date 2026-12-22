"use client";

import { useCallback, useEffect, useState } from "react";
import type { AgentWithUsage, RequestFilters } from "@/lib/repository";
import type { Request } from "@/lib/types";
import { AgentSummary } from "./AgentSummary";
import { CreateRequestForm } from "./CreateRequestForm";
import { Filters } from "./Filters";
import { Message } from "./Message";
import { RequestTable } from "./RequestTable";
import { RunAssignmentButton } from "./RunAssignmentButton";

interface QueueData {
  agents: AgentWithUsage[];
  requests: Request[];
}

// Gets JSON from our API, and throws an error if the answer is not OK
async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered with status ${response.status}`);
  }
  return response.json();
}

// Asks for both lists at the same time
async function fetchQueue(): Promise<QueueData> {
  const [agents, requests] = await Promise.all([
    getJson<AgentWithUsage[]>("/api/agents"),
    getJson<Request[]>("/api/requests"),
  ]);
  return { agents, requests };
}

export function QueueView() {
  const [data, setData] = useState<QueueData | null>(null); // null = not loaded yet
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState<RequestFilters>({}); // {} = show everything

  // useCallback keeps this the same function every time the page is redrawn
  const loadQueue = useCallback(() => {
    fetchQueue()
      .then(setData)
      .catch((error) => {
        console.error("Loading the queue failed:", error);
        setFailed(true);
      });
  }, []);

  // Runs once, when the page opens in the browser
  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  if (failed) {
    return (
      <div role="alert">
        <Message type="error">
          Could not load the queue. Please refresh the page to try again.
        </Message>
      </div>
    );
  }

  if (data === null) {
    return <p role="status">Loading…</p>;
  }

  // Keep a request only when it passes both filters. undefined means "All".
  const visible = data.requests.filter((request) => {
    const status = request.assignedAgentId !== null ? "assigned" : "unassigned";
    return (
      (filters.priority === undefined || request.priority === filters.priority) &&
      (filters.status === undefined || status === filters.status)
    );
  });

  return (
    <>
      <AgentSummary agents={data.agents} />
      <CreateRequestForm onCreated={loadQueue} />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Requests</h2>
        <RunAssignmentButton onDone={loadQueue} />
        <Filters filters={filters} onChange={setFilters} />
        <p role="status" className="text-sm text-gray-600 dark:text-gray-400">
          Showing {visible.length} of {data.requests.length}
        </p>

        {visible.length > 0 ? (
          <RequestTable requests={visible} agents={data.agents} />
        ) : (
          <p className="rounded border border-gray-300 p-4 dark:border-gray-700">
            No requests match these filters
          </p>
        )}
      </section>
    </>
  );
}
