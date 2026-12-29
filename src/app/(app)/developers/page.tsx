import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import DevelopersClientPage from "./client-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Developers",
};

export default function DevelopersPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <DevelopersClientPage />
    </Suspense>
  );
}
