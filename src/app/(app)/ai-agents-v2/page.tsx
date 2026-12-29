import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import AIAgentsV2ListClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function AIAgentsV2ListPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <AIAgentsV2ListClientPage />
    </Suspense>
  );
}
