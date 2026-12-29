import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import TabulationsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function TabulationsPage() {
  return (
    <D4BootSuspense>
      <TabulationsClientPage />
    </D4BootSuspense>
  );
}
