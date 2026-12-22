import { describe, expect, it } from "vitest";
import { createRequestSchema, toFieldErrors } from "@/lib/validation";

const valid = { title: "Fix login", priority: 1, skill: "ui", effortPoints: 2 };

function errorsFor(input: unknown): Record<string, string> {
    const result = createRequestSchema.safeParse(input);
    return result.success ? {} : toFieldErrors(result.error);
}

describe("createRequestSchema", () => {
    it("accepts valid input", () => {
        expect(createRequestSchema.parse(valid)).toEqual(valid);
    });

    it("trims the title", () => {
        const result = createRequestSchema.parse({ ...valid, title: "   abc   " });
        expect(result.title).toBe("abc");
    });

    it("accepts the smallest and largest allowed values", () => {
        expect(errorsFor({ ...valid, title: "abc", priority: 1, effortPoints: 1 })).toEqual({});
        expect(errorsFor({ ...valid, title: "a".repeat(120), priority: 3, effortPoints: 5 })).toEqual({});
    });

    it.each(["ab", "a".repeat(121), "  ab  ", "     ", 123])("rejects title %j", (title) => {
        expect(Object.keys(errorsFor({ ...valid, title }))).toEqual(["title"]);
    });

    it.each([0, 4, 1.5, "1", null])("rejects priority %j", (priority) => {
        expect(Object.keys(errorsFor({ ...valid, priority }))).toEqual(["priority"]);
    });

    it.each(["design", "API", ""])("rejects skill %j", (skill) => {
        expect(Object.keys(errorsFor({ ...valid, skill }))).toEqual(["skill"]);
    });

    it.each([0, 6, 2.5, "2"])("rejects effortPoints %j", (effortPoints) => {
        expect(Object.keys(errorsFor({ ...valid, effortPoints }))).toEqual(["effortPoints"]);
    });

    it.each(["id", "createdAt", "assignedAgentId"])("rejects the extra field %s", (field) => {
        expect(errorsFor({ ...valid, [field]: "x" })).toEqual({
            [field]: "This field is not allowed",
        });
    });
});

describe("toFieldErrors", () => {
    it("gives one clear message for every missing field", () => {
        expect(errorsFor({})).toEqual({
            title: "Title must be 3 to 120 characters",
            priority: "Priority must be 1, 2 or 3",
            skill: "Skill must be one of: api, ui, data, security",
            effortPoints: "Effort must be a whole number from 1 to 5",
        });
    });

    it.each([[null], ["hi"], [[]]])("uses the name form when the input is %j", (input) => {
        expect(Object.keys(errorsFor(input))).toEqual(["form"]);
    });
});
