import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import McpSettingsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function McpSettingsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <McpSettingsClientPage />
    </Suspense>
  );
}
