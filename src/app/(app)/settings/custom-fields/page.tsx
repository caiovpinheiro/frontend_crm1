import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import CustomFieldsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function CustomFieldsPage() {
  // A page v1 embutida usa `useSearchParams()` internamente; embrulhar em
  // Suspense evita o CSR bailout sem precisar alterar o legado.
  return (
    <D4BootSuspense>
      <CustomFieldsV2ClientPage />
    </D4BootSuspense>
  );
}
