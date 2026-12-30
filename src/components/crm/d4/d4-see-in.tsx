"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { UserRole } from "@/lib/prisma-enum-types";

import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { canSeeItem } from "@/lib/nav-visibility";
import { filterVisibleNavItems, toNavItems } from "@/lib/sidebar-catalog";
import { cn } from "@/lib/utils";

type SeeInBase = {
  /** Só o espaçamento/posição de quem usa. */
  className?: string;
  /** Explicação curta na dica. */
  title?: string;
  /** Abre em outra aba: para janelas e formulários com coisa ainda não salva. */
  newTab?: boolean;
};

function SeeIn({ screen, href, onSelect, className, title, newTab }: SeeInBase & { screen: ReactNode; href?: string; onSelect?: () => void }) {
  return (
    <span className={cn("d4-meta", className)} title={title}>
      Veja em{" "}
      {href ? (
        <Link className="d4-link" href={href} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {screen}
        </Link>
      ) : onSelect ? (
        <button type="button" className="d4-link" onClick={onSelect}>
          {screen}
        </button>
      ) : (
        screen
      )}
    </span>
  );
}

/**
 * "Veja em <tela>": a informação existe no CRM, mas em outro lugar (o que ainda não existe usa
 * `D4PendingBadge`). Sem `href` nem `onSelect` fica só o texto; quem usa decide se a pessoa pode abrir.
 */
export function D4SeeIn(props: SeeInBase & { screen: ReactNode; href?: string; onSelect?: () => void }) {
  return <SeeIn {...props} />;
}

const NAV_SCREENS = ["automations", "distribution", "contacts"] as const;
const TEMPLATES = { screen: "Templates do WhatsApp", href: "/settings/whatsapp-templates", allowedRoles: [UserRole.ADMIN, UserRole.MANAGER] };

/** O mesmo, para telas do menu: o atalho só aparece para quem vê a tela no menu (mesmo filtro dele). */
export function D4SeeInNav({ to, ...rest }: SeeInBase & { to: (typeof NAV_SCREENS)[number] | "whatsapp-templates" }) {
  const { role, isSuperAdmin } = useUserRole();
  const { data } = useMyPermissions();
  if (to === "whatsapp-templates") {
    const allowed = canSeeItem(TEMPLATES, { role: role as UserRole | null, isSuperAdmin, permissions: data?.permissions });
    return <SeeIn {...rest} screen={TEMPLATES.screen} href={allowed ? TEMPLATES.href : undefined} />;
  }
  const item = toNavItems(null).find((i) => i.key === to);
  if (!item) return null;
  const allowed = filterVisibleNavItems([item], { role, isSuperAdmin, permissions: data?.permissions }).length > 0;
  return <SeeIn {...rest} screen={item.title} href={allowed ? item.href : undefined} />;
}
