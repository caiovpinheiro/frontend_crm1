import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import ReportsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ReportsPage() {
  return (
    <D4BootSuspense>
      <ReportsV2ClientPage />
    </D4BootSuspense>
  );
}
