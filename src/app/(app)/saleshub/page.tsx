import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import SalesHubClientPage from "./_client";

export const dynamic = "force-dynamic";

export default function SalesHubPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <SalesHubClientPage />
    </Suspense>
  );
}
