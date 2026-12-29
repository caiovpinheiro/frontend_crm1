import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import { PermissionsClientPage } from "./client-page";

export const dynamic = "force-dynamic";

export default function PermissionsPage() {
  return (
    <D4BootSuspense>
      <PermissionsClientPage />
    </D4BootSuspense>
  );
}
