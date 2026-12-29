import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import { PermissionsClientPage } from "./client-page";

export const dynamic = "force-dynamic";

export default function PermissionsPage() {
  return (
    <Suspense>
      <D4BootSkeletonPage />
      <PermissionsClientPage />
    </Suspense>
  );
}
