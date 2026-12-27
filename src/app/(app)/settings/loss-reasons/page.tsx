import { Suspense } from "react";

import ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function LossReasonsPage() {
  return (
    <Suspense fallback={null}>
      <ClientPage />
    </Suspense>
  );
}
