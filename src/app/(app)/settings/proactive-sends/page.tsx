import { Suspense } from "react";

import ProactiveSendsClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function ProactiveSendsPage() {
  return (
    <Suspense>
      <ProactiveSendsClientPage />
    </Suspense>
  );
}
