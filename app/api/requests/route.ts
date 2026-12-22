import { connection, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { createRequest, listRequests } from "@/lib/repository";
import { PRIORITIES } from "@/lib/types";
import { createRequestSchema, toFieldErrors } from "@/lib/validation";

const STATUSES = ["assigned", "unassigned"] as const;

// GET /api/requests
export async function GET(request: NextRequest) {
  await connection();

  const priorityText = request.nextUrl.searchParams.get("priority");
  const statusText = request.nextUrl.searchParams.get("status");

  const priority = PRIORITIES.find((p) => String(p) === priorityText);
  const status = STATUSES.find((s) => s === statusText);

  if (priorityText !== null && priority === undefined) {
    return Response.json({ error: "priority must be 1, 2 or 3" }, { status: 400 });
  }
  if (statusText !== null && status === undefined) {
    return Response.json({ error: "status must be assigned or unassigned" }, { status: 400 });
  }

  return Response.json(listRequests(getDb(), { priority, status }));
}

// POST /api/requests
export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return Response.json({ error: "Content-Type must be application/json" }, { status: 415 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "Body must be a JSON object" }, { status: 400 });
  }

  const result = createRequestSchema.safeParse(body);
  if (!result.success) {
    return Response.json(
      { error: "Validation failed", fields: toFieldErrors(result.error) },
      { status: 422 }
    );
  }

  return Response.json(createRequest(getDb(), result.data), { status: 201 });
}
