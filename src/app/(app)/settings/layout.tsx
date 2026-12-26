"use client";

import { usePathname } from "next/navigation";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { useSettingsDrawer } from "@/features/settings/settings-drawer-context";
import { useIsMobile } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

import { SettingsIndexD4, SettingsNavD4 } from "./_components/settings-nav-d4";
import { SettingsTopD4 } from "./_v2-shell";
import { SettingsSidebar } from "./_components/settings-sidebar";

/**
 * Layout master-detail de /settings.
 *
 * Grid: NavRailV2 | SettingsSidebar (gaveta) | painel direito.
 * A gaveta abre no hover da engrenagem da NavRail; fecha ao sair,
 * salvo se estiver pinada (persistido em localStorage).
 */
export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { open, onDrawerEnter, onDrawerLeave } = useSettingsDrawer();
  const isMobile = useIsMobile();
  const pathname = usePathname();
  const isHub = pathname === "/settings" || pathname === "/settings/";
  const d4 = useUiD4Active();

  // Mobile: lista→detalhe. No hub mostra só o menu (sem NavRail, sem
  // painel direito); numa sub-rota mostra só a página, full-width.
  if (isMobile && isHub && d4) {
    // Nova interface no celular: o índice é o menu D4 em lista, sob o título
    // "Configurações" (o protótipo não tem índice próprio; mesmas seções do menu).
    return (
      <main className="v2-screen flex min-w-0 flex-col overflow-hidden p-3 sm:p-4">
        <SettingsIndexD4 />
      </main>
    );
  }

  // Nova interface no celular: a seção é a região principal da página (o
  // cabeçalho dela fica dentro, sem virar um segundo "banner").
  if (isMobile && !isHub && d4) {
    return (
      <main className="v2-screen flex min-w-0 flex-col overflow-hidden p-3 sm:p-4">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
          {children}
        </div>
      </main>
    );
  }

  if (isMobile && isHub) {
    return (
      <div className="v2-screen flex min-w-0 flex-col overflow-hidden p-3 sm:p-4">
        <SettingsSidebar open />
      </div>
    );
  }

  if (isMobile && !isHub) {
    return (
      <div className="v2-screen flex min-w-0 flex-col overflow-hidden p-3 sm:p-4">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
          {children}
        </div>
      </div>
    );
  }

  if (d4) {
    // Nova interface (protótipo `.b-set`): menu sempre visível ao lado do
    // conteúdo, sem a gaveta da engrenagem; cada coluna rola sozinha. A seção
    // é a região principal; no hub (/settings, que redireciona ao Perfil) o
    // carregamento já traz o próprio <main>.
    const BodyTag: "div" | "main" = isHub ? "div" : "main";
    return (
      <div className="v2-screen d4-set d4-set-top grid min-w-0 overflow-hidden p-3 sm:p-4">
        <NavRailSpacer />
        {/* Protótipo: o cabeçalho "Configurações" fica por cima do menu e da seção. */}
        <div className="d4-set-head">
          <SettingsTopD4 />
        </div>
        <SettingsNavD4 />
        <BodyTag className="relative flex min-w-0 flex-col overflow-hidden">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
            {children}
          </div>
        </BodyTag>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "v2-screen grid min-w-0 grid-rows-[minmax(0,1fr)] gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4",
        // Transição do grid: a coluna do meio anima entre 0 e 288px com
        // os mesmos 720ms / curva do aside CRM do Flow (tokens
        // `--drawer-*`). Sem opacity no painel — só clip + translate.
        //
        // As duas listas de tracks precisam ser ESTRUTURALMENTE iguais
        // (mesma contagem e mesma função por track) — `minmax(240px,288px)`
        // contra um `0px` cru não é interpolável e o browser cai em
        // animação discreta, trocando a largura de uma vez na metade do
        // tempo. Era isso que fazia a gaveta "pular" em vez de deslizar.
        //
        // Track aberta é 288px fixo (e não uma faixa): a sidebar tem a
        // MESMA largura fixa, então a coluna encolhendo apenas a clipa em
        // vez de re-layoutar o conteúdo dela a cada frame.
        "transition-[grid-template-columns] motion-reduce:transition-none",
        open
          ? "grid-cols-[var(--nav-rail-w,72px)_minmax(288px,288px)_minmax(0,1fr)] duration-[var(--drawer-duration)] ease-[var(--ease-drawer-open)]"
          : "grid-cols-[var(--nav-rail-w,72px)_minmax(0px,0px)_minmax(0,1fr)] duration-[var(--drawer-duration-close)] ease-[var(--ease-drawer-close)]",
      )}
    >
      <NavRailSpacer />

      {/* Coluna da sidebar — clipa em 0 quando fechada. Hover na área
          cancela o fechamento iniciado ao sair da engrenagem. */}
      <div
        className="relative min-w-0 overflow-hidden"
        onMouseEnter={onDrawerEnter}
        onMouseLeave={onDrawerLeave}
      >
        <SettingsSidebar open={open} />
      </div>

      <div className="relative flex min-w-0 flex-col overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
          {children}
        </div>
      </div>
    </div>
  );
}
