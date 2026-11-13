/**
 * The top of a page: the page title (the only <h1> on the page), an optional
 * description under it, and optional actions on the right.
 */
import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
      <div className="min-w-0 flex-[1_1_320px]">
        <h1 className="text-[clamp(1.5rem,3.4vw,2rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-fg">
          {title}
        </h1>
        {description ? (
          <p className="mt-[5px] max-w-[66ch] text-base text-fg-muted">{description}</p>
        ) : null}
      </div>
      {/* ml-auto keeps the actions on the right even after they wrap onto their own line. */}
      {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
