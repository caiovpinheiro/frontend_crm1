import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import AnalyticsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics",
};

export default function AnalyticsPage() {
  return (
    <D4BootSuspense>
      <AnalyticsClientPage />
    </D4BootSuspense>
  );
}
