import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import TabulationsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function TabulationsPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <TabulationsClientPage />
    </Suspense>
  );
}
