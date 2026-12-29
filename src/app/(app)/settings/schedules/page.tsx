import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import SchedulesV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function SchedulesPage() {
  return (
    <D4BootSuspense>
      <SchedulesV2ClientPage />
    </D4BootSuspense>
  );
}
