"use client";

import type { ReactNode } from "react";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { TeamChatApp } from "@/features/team-chat/team-chat-app";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export default function BwipoChatClientPage({
  navRail,
}: {
  navRail?: ReactNode;
} = {}) {
  const d4 = useUiD4Active();
  return (
    <div className="v2-screen grid h-full min-h-0 min-w-0 grid-cols-[var(--nav-rail-w,72px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden bg-[var(--bg-base)]">
      {navRail ?? <NavRailSpacer />}
      <main
        data-d4-part={d4 ? "sbody" : undefined}
        className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      >
        <TeamChatApp />
      </main>
    </div>
  );
}
