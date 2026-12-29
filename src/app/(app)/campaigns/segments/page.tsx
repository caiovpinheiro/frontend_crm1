import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import SegmentsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Segmentos",
};

export default function CampaignSegmentsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <SegmentsClientPage />
    </Suspense>
  );
}
