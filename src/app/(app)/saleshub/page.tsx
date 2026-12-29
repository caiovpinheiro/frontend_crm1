import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import SalesHubClientPage from "./_client";

export const dynamic = "force-dynamic";

export default function SalesHubPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <SalesHubClientPage />
    </Suspense>
  );
}
