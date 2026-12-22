"use client";

import { useState } from "react";
import type { AssignmentSummary } from "@/lib/types";
import { Message } from "./Message";
import { REASON_LABELS } from "./RequestTable";

// 1 -> "1 request", 6 -> "6 requests"
function countRequests(count: number): string {
  return count === 1 ? "1 request" : `${count} requests`;
}

function summaryText({ assignedCount, unassigned }: AssignmentSummary): string {
  const waiting =
    unassigned.length === 0
      ? "Nothing is waiting."
      : `${countRequests(unassigned.length)} still waiting.`;

  return assignedCount > 0
    ? `Assigned ${countRequests(assignedCount)}. ${waiting}`
    : `No new assignments. ${waiting}`;
}

export function RunAssignmentButton({ onDone }: { onDone: () => void }) {
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<AssignmentSummary | null>(null);
  const [failed, setFailed] = useState(false);

  async function handleClick() {
    // Remove the result of the last run
    setSummary(null);
    setFailed(false);
    setRunning(true);

    try {
      const response = await fetch("/api/assignments/run", { method: "POST" });
      if (!response.ok) {
        throw new Error(`The server answered with status ${response.status}`);
      }
      setSummary(await response.json());
      onDone(); // tell QueueView to load the requests and agents again
    } catch (error) {
      console.error("Running the assignment failed:", error);
      setFailed(true);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={running}
        className="w-full rounded bg-blue-700 px-4 py-3 font-medium text-white hover:bg-blue-800 disabled:opacity-60 sm:w-auto sm:py-2"
      >
        {running ? "Running…" : "Run assignment"}
      </button>

      {/* Always on the page, so screen readers notice when the text changes */}
      <div aria-live="polite">
        {failed && (
          <Message type="error">Could not run the assignment. Please try again.</Message>
        )}

        {summary && (
          <Message type="success">
            <p>{summaryText(summary)}</p>
            {summary.unassigned.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm">
                {summary.unassigned.map(({ requestId, reason }) => (
                  <li key={requestId}>
                    {requestId} – {REASON_LABELS[reason]}
                  </li>
                ))}
              </ul>
            )}
          </Message>
        )}
      </div>
    </div>
  );
}
