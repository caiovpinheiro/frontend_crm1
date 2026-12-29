import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import AIAgentsV2ListClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function AIAgentsV2ListPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <AIAgentsV2ListClientPage />
    </Suspense>
  );
}
