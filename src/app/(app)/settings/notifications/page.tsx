import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import NotificationsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <NotificationsV2ClientPage />
    </Suspense>
  );
}
