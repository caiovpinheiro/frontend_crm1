import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import TeamV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function TeamPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeletonPage />
      <TeamV2ClientPage />
    </Suspense>
  );
}
