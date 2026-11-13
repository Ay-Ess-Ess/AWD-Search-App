import type { Metadata } from "next";
import { Suspense } from "react";
import { ExtensionScreen } from "@/features/admin/extension/extension-screen";
import { ContentSkeleton } from "@/features/shell/app-shell-skeleton";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().common.adminNav.extension };

export default function ManageExtensionPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ExtensionScreen />
    </Suspense>
  );
}
