import type { RequestFilters } from "@/lib/repository";
import { PRIORITIES } from "@/lib/types";
import { PRIORITY_LABELS } from "./RequestTable";

const STATUSES = ["assigned", "unassigned"] as const;

interface FiltersProps {
  filters: RequestFilters;
  onChange: (filters: RequestFilters) => void;
}

const SELECT_STYLE =
  "min-h-11 w-full rounded border border-gray-300 bg-background px-3 py-2 text-base font-normal dark:border-gray-700";

export function Filters({ filters, onChange }: FiltersProps) {
  return (
    <div className="grid gap-4 sm:flex">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Priority
        <select
          className={SELECT_STYLE}
          value={filters.priority ?? ""}
          onChange={(event) =>
            onChange({
              ...filters,
              // The value is text. "" (All) matches nothing, so it becomes undefined.
              priority: PRIORITIES.find((p) => String(p) === event.target.value),
            })
          }
        >
          <option value="">All</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p].text}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Assignment
        <select
          className={SELECT_STYLE}
          value={filters.status ?? ""}
          onChange={(event) =>
            onChange({
              ...filters,
              status: STATUSES.find((s) => s === event.target.value),
            })
          }
        >
          <option value="">All</option>
          <option value="assigned">Assigned</option>
          <option value="unassigned">Unassigned</option>
        </select>
      </label>
    </div>
  );
}
