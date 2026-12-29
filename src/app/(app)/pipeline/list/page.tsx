import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import V2PipelineListClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function V2PipelineListPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <V2PipelineListClientPage />
    </Suspense>
  );
}
