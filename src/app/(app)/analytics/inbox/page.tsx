import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import InboxAnalyticsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics de Atendimento",
};

export default function InboxAnalyticsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <InboxAnalyticsClientPage />
    </Suspense>
  );
}
