import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import ReportsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ReportsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <ReportsV2ClientPage />
    </Suspense>
  );
}
