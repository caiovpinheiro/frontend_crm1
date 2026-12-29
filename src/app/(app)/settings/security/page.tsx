import { Suspense } from "react";
import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import { SecurityClientPage } from "./client-page";

export const dynamic = "force-dynamic";

export default function SecurityPage() {
  return (
    <Suspense>
      <D4BootSkeleton />
      <SecurityClientPage />
    </Suspense>
  );
}
