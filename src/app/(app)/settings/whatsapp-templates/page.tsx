import { Suspense } from "react";

import ClientPage from "./client-page";

export const dynamic = "force-dynamic";

export default function WhatsAppTemplatesPage() {
  return (
    <Suspense fallback={null}>
      <ClientPage />
    </Suspense>
  );
}
