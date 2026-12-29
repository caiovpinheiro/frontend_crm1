import { Suspense } from "react";

import { D4BootSkeleton } from "@/components/crm/d4/d4-boot-skeleton";
import ProductsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProductsPage() {
  return (
    <Suspense>
      <D4BootSkeleton />
      <ProductsV2ClientPage />
    </Suspense>
  );
}
