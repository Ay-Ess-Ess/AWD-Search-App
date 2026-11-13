/**
 * A visible label above something that is not a single input: a row of
 * chips, or a value that cannot be changed. It looks like the label of a
 * `Field`, so the editor reads as one form.
 */
import type { ReactNode } from "react";

export function LabelledGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="label-caps">{label}</span>
      {children}
    </div>
  );
}
