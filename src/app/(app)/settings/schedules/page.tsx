import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import SchedulesV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function SchedulesPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <SchedulesV2ClientPage />
    </Suspense>
  );
}
