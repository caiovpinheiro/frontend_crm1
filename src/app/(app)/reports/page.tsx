import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import ReportsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ReportsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <ReportsV2ClientPage />
    </Suspense>
  );
}
