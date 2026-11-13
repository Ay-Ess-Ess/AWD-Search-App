import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The centred column every non-admin screen sits in. "narrow" suits forms, "wide" suits tables. */
export function PageContainer({
  width = "wide",
  children,
}: {
  width?: "narrow" | "wide";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full space-y-6 px-4 py-6",
        width === "narrow" ? "max-w-5xl" : "max-w-[1440px]",
      )}
    >
      {children}
    </div>
  );
}
