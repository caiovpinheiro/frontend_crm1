import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import TabulationsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function TabulationsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <TabulationsClientPage />
    </Suspense>
  );
}
