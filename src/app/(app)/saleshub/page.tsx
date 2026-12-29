import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import SalesHubClientPage from "./_client";

export const dynamic = "force-dynamic";

export default function SalesHubPage() {
  return (
    <D4BootSuspense>
      <SalesHubClientPage />
    </D4BootSuspense>
  );
}
