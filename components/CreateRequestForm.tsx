"use client";

import { useState, type ReactNode, type SubmitEvent } from "react";
import { PRIORITIES, SKILLS, type Request } from "@/lib/types";
import { createRequestSchema, toFieldErrors } from "@/lib/validation";
import { Message } from "./Message";
import { PRIORITY_LABELS } from "./RequestTable";

// Inputs always hold text, so every value here is a string
const EMPTY_FORM = { title: "", priority: "", skill: "", effortPoints: "" };

type FieldName = keyof typeof EMPTY_FORM;
type FieldErrors = Record<string, string>;
type FormMessage = { type: "success" | "error"; text: string };

const SAVE_FAILED = "Could not add the request. Please try again.";

export function CreateRequestForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<FormMessage | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); // stop the browser from reloading the page
    setErrors({});
    setMessage(null);

    // STEP 1: check the input here first, with the same rules as the server
    const result = createRequestSchema.safeParse({
      title: form.title,
      priority: Number(form.priority),
      skill: form.skill,
      effortPoints: Number(form.effortPoints),
    });
    if (!result.success) {
      setErrors(toFieldErrors(result.error));
      return;
    }

    // STEP 2: send it to the server
    setSaving(true);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });

      if (response.status === 201) {
        const created: Request = await response.json();
        setMessage({ type: "success", text: `Request ${created.id} added` });
        setForm(EMPTY_FORM);
        onCreated(); // tell QueueView to load the list again
      } else if (response.status === 422) {
        const body: { fields: FieldErrors } = await response.json();
        setErrors(body.fields);
      } else {
        setMessage({ type: "error", text: SAVE_FAILED });
      }
    } catch (error) {
      // For example, the server is not running
      console.error("Adding the request failed:", error);
      setMessage({ type: "error", text: SAVE_FAILED });
    } finally {
      setSaving(false);
    }
  }

  // Everything the four inputs have in common
  function inputProps(name: FieldName) {
    return {
      id: name,
      value: form[name],
      onChange: (event: { target: { value: string } }) =>
        setForm({ ...form, [name]: event.target.value }),
      disabled: saving,
      "aria-invalid": name in errors,
      "aria-describedby": name in errors ? `${name}-error` : undefined,
      className: "min-h-11 w-full rounded border border-gray-300 bg-background px-3 py-2 dark:border-gray-700",
    };
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Add a request</h2>

      {/* noValidate = show our own messages, not the browser's */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded border border-gray-300 p-4 dark:border-gray-700"
      >
        <Field name="title" label="Title" error={errors.title}>
          <input type="text" {...inputProps("title")} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="priority" label="Priority" error={errors.priority}>
            <select {...inputProps("priority")}>
              <option value="">Choose…</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p].text}
                </option>
              ))}
            </select>
          </Field>

          <Field name="skill" label="Skill" error={errors.skill}>
            <select {...inputProps("skill")}>
              <option value="">Choose…</option>
              {SKILLS.map((skill) => (
                <option key={skill} value={skill}>
                  {skill}
                </option>
              ))}
            </select>
          </Field>

          <Field name="effortPoints" label="Effort (1 to 5)" error={errors.effortPoints}>
            <input type="number" min={1} max={5} {...inputProps("effortPoints")} />
          </Field>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded bg-blue-700 px-4 py-3 font-medium text-white hover:bg-blue-800 disabled:opacity-60 sm:w-auto sm:py-2"
        >
          {saving ? "Saving…" : "Add request"}
        </button>

        {/* Always on the page, so screen readers notice when the text changes */}
        <div aria-live="polite">
          {message && <Message type={message.type}>{message.text}</Message>}
        </div>
      </form>
    </section>
  );
}

interface FieldProps {
  name: FieldName;
  label: string;
  error?: string;
  children: ReactNode; // the input or select
}

// A label, its input, and the error message under it
function Field({ name, label, error, children }: FieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-error`} className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
