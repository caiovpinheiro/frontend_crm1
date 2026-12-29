import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import MessageModelsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function MessageModelsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <MessageModelsV2ClientPage />
    </Suspense>
  );
}
