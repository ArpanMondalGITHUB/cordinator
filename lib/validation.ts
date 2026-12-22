import z from "zod";
import { PRIORITIES, SKILLS } from "./types";

const TITLE_MESSAGE = "Title must be 3 to 120 characters";
const EFFORT_MESSAGE = "Effort must be a whole number from 1 to 5";

export const createRequestSchema = z.strictObject({
  title: z
    .string({ error: TITLE_MESSAGE })
    .trim() 
    .min(3, { error: TITLE_MESSAGE })
    .max(120, { error: TITLE_MESSAGE }),
  priority: z.literal(PRIORITIES, { error: "Priority must be 1, 2 or 3" }),
  skill: z.enum(SKILLS, { error: `Skill must be one of: ${SKILLS.join(", ")}` }),
  effortPoints: z
    .number({ error: EFFORT_MESSAGE })
    .int({ error: EFFORT_MESSAGE })
    .min(1, { error: EFFORT_MESSAGE })
    .max(5, { error: EFFORT_MESSAGE }),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;

export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};

  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        fields[key] = "This field is not allowed";
      }
      continue;
    }

    const field = String(issue.path[0] ?? "form");
    fields[field] ??= issue.message;
  }

  return fields;
}
