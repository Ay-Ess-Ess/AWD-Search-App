/**
 * A visible label above something that is not a single input: a row of
 * choices (SegmentedControl) or a value that cannot be changed. It looks like
 * the label of a `Field`, so the editor reads as one form.
 */
import type { ReactNode } from "react";

export function LabelledGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    // items-start keeps a row of choices as narrow as its content instead of stretching it.
    <div className="flex flex-col items-start gap-1">
      <span className="text-sm font-medium text-fg">{label}</span>
      {children}
    </div>
  );
}
