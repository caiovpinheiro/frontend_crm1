import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function WhatsAppTemplatesPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <ClientPage />
    </Suspense>
  );
}
