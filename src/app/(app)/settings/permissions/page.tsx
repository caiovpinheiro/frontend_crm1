import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import { PermissionsClientPage } from "./client-page";

export const dynamic = "force-dynamic";

export default function PermissionsPage() {
  return (
    <Suspense>
      <D4BootSkeleton />
      <PermissionsClientPage />
    </Suspense>
  );
}
