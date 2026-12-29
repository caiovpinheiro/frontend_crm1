"use client";

/**
 * Painel admin da plataforma na nova interface (D4). Sem par no protótipo: segue a moldura
 * do CRM (trilho à esquerda, barra de baixo no celular), o cabeçalho D4PageHeader com ⌘K e o
 * selo "Só super-admin", e Organizações · Faturamento · Monitoramento como abas do cabeçalho
 * (troca de moldura aprovada pelo dono). O acesso não muda: o layout do servidor continua
 * mandando para "/" quem não é super-admin.
 *
 * A troca é feita no cliente (a preferência D4 mora no navegador): a página do servidor manda
 * as duas versões e `AdminD4Switch` mostra uma. Sem D4, a árvore clássica sai idêntica.
 */
import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconLock } from "@tabler/icons-react";

import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/** Mostra `d4` com a nova interface ligada; senão os filhos (clássica) sem nenhum elemento a mais. */
export function AdminD4Switch({ d4, children }: { d4: React.ReactNode; children: React.ReactNode }) {
  return useUiD4Active() ? <>{d4}</> : <>{children}</>;
}

const LINKS = [
  { href: "/admin/organizations", label: "Organizações" },
  { href: "/admin/billing", label: "Faturamento" },
  { href: "/admin/monitoring", label: "Monitoramento" },
];

/** Abas do painel (ligações de página, como as seções de Automações). */
function AdminTabs() {
  const pathname = usePathname() ?? "";
  return (
    <nav className="d4-seg d4-k1-ad-tabs" aria-label="Painel admin">
      {LINKS.map((l) => {
        const on = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link key={l.href} href={l.href} className="d4-seg-item" aria-current={on ? "page" : undefined}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Selo de acesso, depois do ⌘K como no protótipo. */
export function AdminOnlyBadge() {
  return (
    <D4Badge tone="info" icon={<IconLock aria-hidden />} className="d4-k1-ad-badge">
      Só super-admin
    </D4Badge>
  );
}

/** Peças comuns do cabeçalho das telas do painel: abas, ⌘K e o selo de acesso. */
export function adminHeaderSlots(opts?: { tabs?: boolean }) {
  return {
    className: "d4-k1-ph d4-k1-ad-ph",
    tabs: opts?.tabs === false ? undefined : <AdminTabs />,
    globalSearch: <D4Cmdk />,
    extras: <AdminOnlyBadge />,
  };
}

/**
 * Moldura do CRM em arquivo à parte, carregada só com a nova interface: ela traz o CSS do grupo
 * (app) (globals-v2), que muda tokens usados pela clássica do painel. Assim a clássica não o carrega.
 */
const AdminCrmFrame = dynamic(() => import("./admin-d4-frame").then((m) => m.AdminCrmFrame), { ssr: false });

/** Moldura do painel admin: na clássica, o cabeçalho e o <main> de antes, iguais. */
export function AdminFrame({ classicHeader, children }: { classicHeader: React.ReactNode; children: React.ReactNode }) {
  const d4 = useUiD4Active();
  if (!d4) {
    return (
      <div className="flex min-h-screen flex-col">
        {classicHeader}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    );
  }
  return <AdminCrmFrame>{children}</AdminCrmFrame>;
}
