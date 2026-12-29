import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import CustomFieldsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function CustomFieldsPage() {
  // A page v1 embutida usa `useSearchParams()` internamente; embrulhar em
  // Suspense evita o CSR bailout sem precisar alterar o legado.
  return (
    <Suspense fallback={null}>
      <D4BootSkeleton />
      <CustomFieldsV2ClientPage />
    </Suspense>
  );
}
