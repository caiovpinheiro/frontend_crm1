import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import SchedulesV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function SchedulesPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <SchedulesV2ClientPage />
    </Suspense>
  );
}
