import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import MessageModelsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function MessageModelsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <MessageModelsV2ClientPage />
    </Suspense>
  );
}
