import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import DevelopersClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Developers",
};

export default function DevelopersPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <DevelopersClientPage />
    </Suspense>
  );
}
