import { Suspense } from "react";
import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import { SecurityClientPage } from "./client-page";

export const dynamic = "force-dynamic";

export default function SecurityPage() {
  return (
    <Suspense>
      <D4BootSkeletonPage />
      <SecurityClientPage />
    </Suspense>
  );
}
