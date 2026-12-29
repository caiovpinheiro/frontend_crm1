import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import SegmentsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Segmentos",
};

export default function CampaignSegmentsPage() {
  return (
    <D4BootSuspense>
      <SegmentsClientPage />
    </D4BootSuspense>
  );
}
