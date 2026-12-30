"use client";

import { IconPlus, IconUsers } from "@tabler/icons-react";
import { useRef } from "react";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PageHeader } from "@/components/crm/page-header";
import { PagePrimaryButton } from "@/components/crm/page-toolbar";
import { RestrictedScreen } from "@/components/crm/restricted-screen";
import { useRequireManager } from "@/hooks/use-user-role";
import OldSegmentsPage from "@/features/legacy-v1/campaigns-segments";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export default function SegmentsClientPage() {
  const { ready, isManagerUp } = useRequireManager();
  const openNewRef = useRef<(() => void) | null>(null);
  const d4 = useUiD4Active();

  if (ready && !isManagerUp) return <RestrictedScreen />;

  if (d4) {
    return (
      <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
        <NavRailSpacer />
        <main className="d4-tk-page d4-k1-sg-page min-w-0 overflow-auto">
          <OldSegmentsPage variant="d4" />
        </main>
      </div>
    );
  }

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-scr-end flex min-w-0 flex-col gap-3.5 overflow-auto pr-2">
        <PageHeader
          back={{ href: "/campaigns", label: "Campanhas" }}
          icon={<IconUsers size={22} />}
          title="Segmentos"
          actions={
            <PagePrimaryButton type="button" onClick={() => openNewRef.current?.()}>
              <IconPlus size={16} /> Novo segmento
            </PagePrimaryButton>
          }
        />
        <OldSegmentsPage
          hideHeader
          hideToolbar
          onRegisterOpenNew={(openNew) => {
            openNewRef.current = openNew;
          }}
        />
      </main>
    </div>
  );
}
