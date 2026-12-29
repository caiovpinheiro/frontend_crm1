import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import ProactiveSendsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProactiveSendsPage() {
  return (
    <Suspense>
      <D4BootSkeleton />
      <ProactiveSendsClientPage />
    </Suspense>
  );
}
