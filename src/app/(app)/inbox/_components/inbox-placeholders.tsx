import { IconBriefcase, IconDeviceLaptop, IconMessageCircle, IconUser } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4/d4-state";
import { CARD_SURFACE_CLASS } from "@/components/crm/sortable-header";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

export function EmptyChatArea({ d4 = false }: { d4?: boolean }) {
  if (d4) {
    return (
      <section className="d4-ix-none" aria-label="Conversa">
        <D4State
          icon={IconMessageCircle}
          title="Selecione uma conversa"
          text="Mensagens, ligações e o histórico do contato aparecem aqui."
        />
      </section>
    );
  }
  // `h-full min-h-0` cobre a coluna do grid; o card fica no centro do
  // container de conversa (não da página). Sem isso o main colapsava e
  // sobrava faixa vazia no F5.
  return (
    <main className="flex h-full min-h-0 w-full flex-col items-center justify-center p-6">
      <div
        className={cn(
          CARD_SURFACE_CLASS,
          "flex w-full max-w-md flex-col items-center px-8 py-12 text-center",
        )}
      >
        <div className="relative flex h-16 w-20 items-center justify-center text-primary">
          <IconDeviceLaptop size={64} stroke={1.25} aria-hidden />
          <IconMessageCircle
            className="absolute -translate-y-0.5"
            size={24}
            stroke={1.75}
            aria-hidden
          />
        </div>
        <h2 className="mt-6 font-display text-xl font-bold tracking-tight text-foreground">
          Selecione uma conversa
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
          Mensagens, ligações e o histórico do contato aparecem aqui.
        </p>
      </div>
    </main>
  );
}

export function NoDealTab({ message }: { message: string }) {
  const d4 = useUiD4Active();
  if (d4) {
    return <D4State icon={IconBriefcase} title="Nenhum negócio vinculado" text={message} headingLevel={3} />;
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-[var(--text-muted)]">
      <div className="font-display text-[13px] font-semibold">
        Nenhum negocio vinculado
      </div>
      <p className="max-w-xs text-[12px]">{message}</p>
    </div>
  );
}

export function EmptyAside() {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <aside className="d4-ix-none" aria-label="Detalhes do contato">
        <D4State icon={IconUser} title="Sem contato selecionado." />
      </aside>
    );
  }
  return (
    <aside
      aria-label="Detalhes do contato"
      // `h-full min-h-0` — mesma correção do EmptyChatArea. Sem isso,
      // quando o aside NÃO é colapsado (ex.: preferência do usuário
      // salva como aberto), o placeholder ficava com altura de conteúdo
      // e sobrava uma faixa vazia embaixo.
      className="flex h-full min-h-0 w-full items-center justify-center rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] p-6 text-center text-[12px] text-[var(--text-muted)] backdrop-blur-md shadow-[var(--glass-shadow)]"
    >
      Sem contato selecionado.
    </aside>
  );
}
