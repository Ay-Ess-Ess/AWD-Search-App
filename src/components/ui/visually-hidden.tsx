/**
 * Text that screen readers announce but nobody sees.
 * Use it to name something that is only an icon or a colour on screen.
 */
import type { ComponentProps } from "react";

import { cn } from "@/lib/cn";

export function VisuallyHidden({ className, ...rest }: ComponentProps<"span">) {
  return <span className={cn("sr-only", className)} {...rest} />;
}
