import type { ReactNode } from "react";

export const inputStyles =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:bg-subtle disabled:text-muted";

/** Satır içi küçük açılır menüler için (tam genişlik değil). */
export const compactSelectStyles =
  "h-8 w-auto rounded-lg border border-line bg-surface px-2.5 text-xs text-ink focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:bg-subtle disabled:text-muted";

type FieldProps = {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
};

export function Field({ label, htmlFor, hint, aside, children }: FieldProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
