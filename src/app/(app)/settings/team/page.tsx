import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import TeamV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function TeamPage() {
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <TeamV2ClientPage />
    </Suspense>
  );
}
