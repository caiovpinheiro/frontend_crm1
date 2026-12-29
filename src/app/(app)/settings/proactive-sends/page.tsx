import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import ProactiveSendsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProactiveSendsPage() {
  return (
    <Suspense>
      <D4BootSkeletonPage />
      <ProactiveSendsClientPage />
    </Suspense>
  );
}
