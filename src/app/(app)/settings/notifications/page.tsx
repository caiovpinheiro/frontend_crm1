import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import NotificationsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <NotificationsV2ClientPage />
    </Suspense>
  );
}
