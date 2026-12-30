import type { ReactNode } from "react";
import { IconChevronRight, type Icon as TablerIcon } from "@tabler/icons-react";

/**
 * Linha do tempo da nova interface (protótipo `timelineHtml`): agrupa por dia, liga os ícones por
 * uma linha, deixa os marcos à vista e guarda o resto em "N atividades em detalhe" (aberto só no
 * dia mais recente). Quem usa monta o texto de cada evento.
 */
export type D4TimelineEntry = {
  key: string;
  at: Date;
  icon: TablerIcon;
  /** Marco (criou o negócio, mudou de etapa, ganho, perdido): fica fora do "em detalhe". */
  mile: boolean;
  tone?: "note" | "success";
  text: string;
  by?: string | null;
  /** De onde veio a ação automática (automação e card), abaixo do autor. */
  origin?: ReactNode;
};

function dayLabel(d: Date, now: Date): string {
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (day === today) return "Hoje";
  if (day === today - 86_400_000) return "Ontem";
  return d.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

function groupByDay(entries: D4TimelineEntry[], now: Date) {
  const groups: { day: string; items: D4TimelineEntry[] }[] = [];
  entries
    .filter((e) => !Number.isNaN(e.at.getTime()))
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .forEach((e) => {
      const day = dayLabel(e.at, now);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(e);
      else groups.push({ day, items: [e] });
    });
  return groups;
}

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function TimelineItem({ e }: { e: D4TimelineEntry }) {
  const Icon = e.icon;
  return (
    <li className="d4-tl-item" data-mile={e.mile ? "" : undefined} data-tone={e.tone}>
      <span className="d4-tl-icon" aria-hidden="true">
        <Icon />
      </span>
      <div className="d4-tl-body">
        {e.text}
        {e.by ? <span className="d4-tl-by">{e.by}</span> : null}
        {e.origin ? <span className="d4-tl-by">{e.origin}</span> : null}
      </div>
      <time className="d4-tl-time" dateTime={e.at.toISOString()}>
        {hhmm(e.at)}
      </time>
    </li>
  );
}

export function D4Timeline({ entries, now = new Date() }: { entries: D4TimelineEntry[]; now?: Date }) {
  return (
    <div className="d4-tl">
      {groupByDay(entries, now).map((g, gi) => {
        const miles = g.items.filter((e) => e.mile);
        const rest = g.items.filter((e) => !e.mile);
        return (
          <section key={g.day} className="d4-tl-group" aria-label={g.day}>
            <h3 className="d4-tl-day">{g.day}</h3>
            {miles.length ? (
              <ol className="d4-tl-list">
                {miles.map((e) => (
                  <TimelineItem key={e.key} e={e} />
                ))}
              </ol>
            ) : null}
            {rest.length ? (
              <details className="d4-tl-more" open={gi === 0 ? true : undefined}>
                <summary>
                  <IconChevronRight aria-hidden="true" />
                  <span>
                    {rest.length} {rest.length === 1 ? "atividade" : "atividades"} em detalhe
                  </span>
                </summary>
                <ol className="d4-tl-list">
                  {rest.map((e) => (
                    <TimelineItem key={e.key} e={e} />
                  ))}
                </ol>
              </details>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
