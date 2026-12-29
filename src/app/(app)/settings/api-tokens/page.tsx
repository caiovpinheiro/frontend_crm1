import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import ApiTokensV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ApiTokensPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <ApiTokensV2ClientPage />
    </Suspense>
  );
}
