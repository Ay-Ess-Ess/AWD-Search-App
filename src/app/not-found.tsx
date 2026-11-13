import Link from "next/link";
import { getMessages } from "@/i18n";
import { HOME_ROUTE } from "@/lib/routes";

/** Shown for any address that does not exist. Kept to plain markup on purpose: it ships with every route. */
export default function NotFound() {
  const t = getMessages();
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm space-y-3 text-center">
        <h1 className="text-xl font-semibold">{t.common.notFound.title}</h1>
        <p className="text-fg-muted">{t.common.notFound.body}</p>
        <Link
          href={HOME_ROUTE}
          className="inline-flex h-8 items-center rounded-md bg-accent px-3 font-medium text-on-accent hover:bg-accent-hover"
        >
          {t.common.notFound.action}
        </Link>
      </div>
    </main>
  );
}
