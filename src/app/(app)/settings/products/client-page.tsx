"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  IconBoxMultiple,
  IconMessage,
  IconPackage,
  IconTicket,
} from "@tabler/icons-react";

import { ProductMessagesPage } from "@/features/products-v2/product-messages-page";
import { ProductsV2Page } from "@/features/products-v2/products-page";
import { CatalogsManager } from "@/features/catalogs-v2/catalogs-page";
import { QuotasPage } from "@/features/quotas/quotas-page";
import { RestrictedScreen } from "@/components/crm/restricted-screen";
import { useUserRole } from "@/hooks/use-user-role";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { canSeeItem, type Viewer } from "@/lib/nav-visibility";
import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";
import { SettingsHeaderNav, type SettingsTab } from "../_components/settings-tabs";
import { BackToProductsD4 } from "@/features/products-v2/back-to-products-d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

const TAB_META: (SettingsTab & { permission: string })[] = [
  { id: "catalog", label: "Catálogo", icon: IconBoxMultiple, permission: "catalog:view" },
  { id: "products", label: "Produtos", icon: IconPackage, permission: "product:view" },
  { id: "cotas", label: "Cotas de desconto", icon: IconTicket, permission: "quota:view" },
  { id: "mensagens", label: "Mensagens", icon: IconMessage, permission: "product:view" },
];

/** Itens do ⋯ do cartão de Produtos na nova interface. */
const D4_RELATED: Record<string, { label: string; description: string; icon: typeof IconPackage; separated?: boolean }> = {
  catalog: { label: "Catálogos", description: "Grupos de produtos com as mesmas regras", icon: IconBoxMultiple, separated: true },
  cotas: { label: "Cotas de desconto", description: "Cupons com quantidade e validade", icon: IconTicket },
  mensagens: { label: "Mensagens", description: "Texto enviado ao cliente com o produto", icon: IconMessage },
};

export default function ProductsV2ClientPage() {
  const d4 = useUiD4Active();
  const router = useRouter();
  const params = useSearchParams();
  const { role, isSuperAdmin } = useUserRole();
  const { data: myPerms } = useMyPermissions();

  const viewer: Viewer = useMemo(
    () => ({
      role: role ?? undefined,
      isSuperAdmin,
      permissions: myPerms?.permissions ?? [],
    }),
    [role, isSuperAdmin, myPerms?.permissions],
  );

  const tabs = useMemo(
    () => TAB_META.filter((t) => canSeeItem({ requiredPermission: t.permission }, viewer)),
    [viewer],
  );

  const [productMenu, setProductMenu] = useState<ReactNode>(null);

  const requested = params.get("tab");
  const active = tabs.some((t) => t.id === requested)
    ? (requested as string)
    : tabs.some((t) => t.id === "products")
      ? "products"
      : tabs[0]?.id ?? "products";

  const setActive = useCallback(
    (id: string) => {
      const sp = new URLSearchParams(params.toString());
      sp.set("tab", id);
      router.replace(`/settings/products?${sp.toString()}`);
    },
    [params, router],
  );

  // Nova interface: sem abas. As outras telas abrem pelo ⋯ do cartão de Produtos
  // e voltam por "‹ Produtos". Sem acesso a Produtos não há cartão: ficam as abas.
  const d4Hub = d4 && tabs.some((t) => t.id === "products");
  const d4Related = tabs
    .filter((t) => t.id !== "products")
    .map((t) => ({ ...D4_RELATED[t.id], onSelect: () => setActive(t.id) }));

  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Produtos"
      description="Catálogo, produtos, cotas e mensagens de envio"
      icon={<IconPackage size={22} />}
      shrinkActions
    >
      {tabs.length === 0 ? (
        <RestrictedScreen
          inShell
          title="Acesso restrito"
          description="Você não tem permissão para ver estas seções."
        />
      ) : (
        <>
          {d4Hub ? (
            active !== "products" && <BackToProductsD4 />
          ) : (
            <SettingsHeaderNav
              inTitle
              tabs={tabs}
              active={active}
              onChange={setActive}
              trailing={active === "products" ? productMenu : undefined}
            />
          )}
          {active === "catalog" && <CatalogsManager />}
          {active === "products" && (
            <ProductsV2Page onHeaderMenu={setProductMenu} d4Related={d4Related} />
          )}
          {active === "cotas" && <QuotasPage />}
          {active === "mensagens" && <ProductMessagesPage />}
        </>
      )}
    </SettingsV2Shell>
  );
}
