import type { ReactNode } from "react";

const STYLES = {
  success:
    "border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200",
  error:
    "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
};

interface MessageProps {
  type: "success" | "error";
  children: ReactNode; // what to show inside the box
}

// A green or red box. Put it inside an element with aria-live or role="alert",
// so screen readers read it out when it appears.
export function Message({ type, children }: MessageProps) {
  return (
    <div className={`rounded border p-3 wrap-anywhere ${STYLES[type]}`}>{children}</div>
  );
}
