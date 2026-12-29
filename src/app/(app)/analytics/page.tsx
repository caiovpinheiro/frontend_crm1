import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import AnalyticsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics",
};

export default function AnalyticsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <AnalyticsClientPage />
    </Suspense>
  );
}
