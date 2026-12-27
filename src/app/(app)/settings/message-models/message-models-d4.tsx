"use client";

/**
 * Modelos de mensagem na nova interface. O protótipo tem duas telas
 * (`#/settings/templates-do-whatsapp` e `#/settings/respostas-rapidas`); o CRM
 * tem um hub só. Aqui um seletor no topo do conteúdo troca entre elas, na ordem
 * do protótipo, seguidas do que só o CRM tem (Internos, Flows).
 *
 * Decisões: a "Visão geral" (KPIs) sai: cada número foi para o subtítulo do
 * cartão, para o contador do seletor ou para um filtro (mapa no PR).
 * `?tab=overview` abre Templates. O "Novo modelo" com escolha de tipo deixa de
 * existir: cada cartão tem o próprio botão.
 */
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { IconBolt, IconBrandWhatsapp, IconFileText, IconHierarchy } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4";
import { D4CfgSeg } from "@/components/crm/d4/d4-config-j2";
import { apiUrl } from "@/lib/api";
import { useQuickReplies } from "@/features/conversations-settings/hooks/use-quick-replies";
import InternalTemplatesPage from "@/features/legacy-v1/settings/templates";
import WhatsAppTemplatesPage from "@/features/legacy-v1/settings/whatsapp-templates";
import MessageModelsHubPage from "@/features/legacy-v1/settings/message-models";
import { QuickRepliesD4 } from "./quick-replies-d4";

type Tab = "whatsapp" | "quick" | "internal" | "flows";
const TABS: Tab[] = ["whatsapp", "quick", "internal", "flows"];

function usePerms() {
  const { data: session } = useSession();
  const { data } = useQuery<{ permissionKeys: string[] }>({
    queryKey: ["settings-permissions-panel"],
    queryFn: async () => {
      const r = await fetch(apiUrl("/api/settings/permissions"));
      if (!r.ok) return { permissionKeys: [] };
      return r.json();
    },
  });
  const perms = new Set(data?.permissionKeys ?? []);
  const role = (session?.user as { role?: string } | undefined)?.role;
  const isGestor = role === "ADMIN" || role === "MANAGER";
  return {
    canSubmitMeta: isGestor || perms.has("*") || perms.has("template:submit_meta"),
    canViewTemplates: isGestor || perms.has("*") || perms.has("template:view"),
  };
}

export function MessageModelsD4() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { canSubmitMeta, canViewTemplates } = usePerms();

  const raw = searchParams.get("tab") ?? "whatsapp";
  const asked: Tab = (TABS as string[]).includes(raw) ? (raw as Tab) : "whatsapp";
  const allowed = (t: Tab) => (t === "whatsapp" || t === "flows" ? canSubmitMeta : canViewTemplates);
  const tab: Tab = allowed(asked) ? asked : (TABS.find(allowed) ?? asked);

  const setTab = React.useCallback(
    (next: Tab) => {
      const sp = new URLSearchParams(searchParams.toString());
      sp.set("tab", next);
      sp.delete("new");
      sp.delete("create");
      router.replace(`${pathname}?${sp.toString()}`);
    },
    [router, pathname, searchParams],
  );

  const { data: quick = [] } = useQuickReplies("", canViewTemplates);
  const { data: internals = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: async () => {
      const r = await fetch(apiUrl("/api/templates"));
      if (!r.ok) throw new Error(`Falha ao carregar modelos internos (HTTP ${r.status}).`);
      return r.json() as Promise<unknown[]>;
    },
    enabled: canViewTemplates,
  });
  const { data: flows = [] } = useQuery({
    queryKey: ["whatsapp-flow-definitions"],
    queryFn: async () => {
      const r = await fetch(apiUrl("/api/whatsapp-flow-definitions"));
      if (!r.ok) return [] as unknown[];
      return r.json() as Promise<unknown[]>;
    },
    enabled: canSubmitMeta,
  });

  if (!canSubmitMeta && !canViewTemplates) {
    return <D4State kind="denied" title="Sem acesso aos modelos de mensagem" text="Peça a um administrador a permissão de modelos." headingLevel={2} />;
  }

  return (
    <div className="d4-j2-mm">
      <div className="d4-j2-mmseg">
        <D4CfgSeg<Tab>
          label="Tipo de modelo"
          value={tab}
          onChange={setTab}
          items={[
            { value: "whatsapp", label: "Templates do WhatsApp", icon: <IconBrandWhatsapp aria-hidden />, disabled: !canSubmitMeta },
            { value: "quick", label: "Respostas rápidas", count: quick.length, icon: <IconBolt aria-hidden />, disabled: !canViewTemplates },
            { value: "internal", label: "Internos", count: internals.length, icon: <IconFileText aria-hidden />, disabled: !canViewTemplates },
            { value: "flows", label: "Flows", count: flows.length, icon: <IconHierarchy aria-hidden />, disabled: !canSubmitMeta },
          ]}
        />
      </div>
      {/* Em migração (só no branch): Templates, Internos e Flows ainda mostram o corpo clássico. */}
      {tab === "quick" ? <QuickRepliesD4 /> : null}
      {tab === "whatsapp" ? <WhatsAppTemplatesPage embedded /> : null}
      {tab === "internal" ? <InternalTemplatesPage embedded /> : null}
      {tab === "flows" ? <MessageModelsHubPage /> : null}
    </div>
  );
}
