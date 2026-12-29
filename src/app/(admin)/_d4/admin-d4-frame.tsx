"use client";

/**
 * Moldura do CRM para o painel admin na nova interface: trilho à esquerda, barra de baixo no
 * celular e os provedores que eles usam no layout (app). Carregada sob demanda pelo AdminFrame
 * só com a D4, junto com o CSS do grupo (app).
 */
import "@/styles/globals-v2.css";

import * as React from "react";

import { AgentStatusProvider } from "@/components/crm/agent-status-context";
import { MobileBottomNav } from "@/components/crm/mobile-bottom-nav";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { NavRailV2 } from "@/components/crm/nav-rail-v2";
import { NavMessageAlertsProvider } from "@/components/layout/nav-message-alerts";
import { SettingsDrawerProvider } from "@/features/settings/settings-drawer-context";

export function AdminCrmFrame({ children }: { children: React.ReactNode }) {
  return (
    <SettingsDrawerProvider>
      <AgentStatusProvider>
        <NavMessageAlertsProvider>
          <div className="v2-root v2-min-screen">
            <div className="v2-nav-rail-fixed fixed z-40 max-md:hidden">
              <NavRailV2 />
            </div>
            <div className="v2-screen d4-k1-ad grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
              <NavRailSpacer />
              <main data-d4-part="sbody" className="d4-tk-page d4-k1-ad-main min-h-0 min-w-0 overflow-auto">
                {children}
              </main>
            </div>
            <MobileBottomNav />
          </div>
        </NavMessageAlertsProvider>
      </AgentStatusProvider>
    </SettingsDrawerProvider>
  );
}
