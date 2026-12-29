import { Suspense } from "react";

import { D4BootSkeletonPage } from "@/components/crm/d4/d4-boot-skeleton-page";
import ProductsV2ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProductsPage() {
  return (
    <Suspense>
      <D4BootSkeletonPage />
      <ProductsV2ClientPage />
    </Suspense>
  );
}
