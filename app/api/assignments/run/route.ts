import { getDb } from "@/lib/db";
import { runAssignmentAndSave } from "@/lib/repository";

// POST /api/assignments/run
export async function POST() {
  try {
    return Response.json(runAssignmentAndSave(getDb()));
  } catch (error) {
    // The full error is for us, in the server window. The user gets a simple message.
    console.error("Run assignment failed:", error);
    return Response.json(
      { error: "Could not run the assignment. Please try again." },
      { status: 500 }
    );
  }
}
