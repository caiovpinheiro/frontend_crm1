import { AppLoading, type AppLoadingProps } from "@/components/crm/app-loading";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { cn } from "@/lib/utils";

/**
 * Compat: `PageLoading` / `PanelLoading` / `RouteLoading` delegam para
 * `AppLoading` inline (marca B + cometa). Um loader só, centro do pane.
 */

/** Loader de container / painel (settings, lista, chat). */
export function PageLoading(props: Pick<AppLoadingProps, "skeleton" | "skeletonHead">) {
  return <AppLoading variant="inline" className="min-h-0 flex-1" {...props} />;
}

export function PanelLoading() {
  return <AppLoading variant="inline" className="min-h-0 flex-1" />;
}

/**
 * Gate sem chrome da página (ex.: redirect do /pipeline).
 * Centro do main, abaixo da NavRail. Não usar junto com AppLoading
 * da lista — um loader por paint.
 */
export function RouteLoading({
  skeleton,
  nested = false,
}: Pick<AppLoadingProps, "skeleton"> & {
  /** Já está dentro de um layout com menu e cabeçalho (Configurações). Só a nova interface usa. */
  nested?: boolean;
}) {
  return (
    <div
      className={cn(
        "v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] overflow-hidden bg-background",
        nested && "d4-apl-nested",
      )}
    >
      <NavRailSpacer />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <PageLoading skeleton={skeleton} skeletonHead={!nested} />
      </main>
    </div>
  );
}
