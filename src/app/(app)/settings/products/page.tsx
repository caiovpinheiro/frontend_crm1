import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import ProductsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProductsPage() {
  return (
    <D4BootSuspense>
      <ProductsV2ClientPage />
    </D4BootSuspense>
  );
}
