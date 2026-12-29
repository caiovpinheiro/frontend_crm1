import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import AIAgentV2EditClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function AIAgentV2EditPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <AIAgentV2EditClientPage />
    </Suspense>
  );
}
