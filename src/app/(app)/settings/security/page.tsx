import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import { SecurityClientPage } from "./client-page";

export const dynamic = "force-dynamic";

export default function SecurityPage() {
  return (
    <D4BootSuspense>
      <SecurityClientPage />
    </D4BootSuspense>
  );
}
