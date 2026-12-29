import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import ProactiveSendsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProactiveSendsPage() {
  return (
    <D4BootSuspense>
      <ProactiveSendsClientPage />
    </D4BootSuspense>
  );
}
