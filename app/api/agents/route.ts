import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { listAgents } from "@/lib/repository";

// GET /api/agents
export async function GET() {
  await connection();

  return Response.json(listAgents(getDb()));
}
