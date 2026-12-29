import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import SegmentsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Segmentos",
};

export default function CampaignSegmentsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <SegmentsClientPage />
    </Suspense>
  );
}
