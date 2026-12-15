import type * as React from "react";
import { IconMessageOff } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

import { D4ChannelIcon, type D4Channel } from "./d4-avatar";
import { D4UnreadCount } from "./d4-deal-pieces";
import { formatMessageTimeD4 } from "./format";

/**
 * K10 + K09 — a mesma caixa de prévia em toda representação de negócio (card,
 * linha e fila, aberto ou fechado), com o contador azul junto dela. A lista da
 * Inbox continua com texto solto, porque cada item ali já é a conversa.
 *
 * `layout="card"`: duas linhas (Kanban, fila). `layout="row"`: uma linha (Lista).
 * Com `href` ou `onClick` vira link/botão que abre a conversa.
 */
export function D4MessagePreview({
  channel,
  text,
  at,
  unread = 0,
  layout = "card",
  href,
  onClick,
  now,
  className,
}: {
  channel?: D4Channel | string | null;
  /** Texto da última mensagem; vazio = "Sem conversa". */
  text?: string | null;
  at?: Date | string | null;
  unread?: number;
  layout?: "card" | "row";
  href?: string;
  onClick?: (event: React.MouseEvent<HTMLElement>) => void;
  now?: Date;
  className?: string;
}) {
  const empty = !text;
  const time = at ? formatMessageTimeD4(at, now) : "";
  const inner = empty ? (
    <>
      <IconMessageOff aria-hidden="true" size={16} />
      <span className="d4-prev-t">Sem conversa</span>
    </>
  ) : (
    <>
      {channel ? <D4ChannelIcon channel={channel} /> : null}
      <span className="d4-prev-t">{text}</span>
      {time || unread ? (
        <span className="d4-prev-m">
          {time ? <span className="d4-meta">{time}</span> : null}
          <D4UnreadCount count={unread} />
        </span>
      ) : null}
    </>
  );
  const props = {
    className: cn("d4-prev", className),
    "data-layout": layout === "row" ? "row" : undefined,
    "data-empty": empty ? "" : undefined,
  };
  if (href && !empty) {
    return (
      <a {...props} href={href} onClick={onClick}>
        {inner}
      </a>
    );
  }
  if (onClick && !empty) {
    return (
      <button type="button" {...props} onClick={onClick}>
        {inner}
      </button>
    );
  }
  return <div {...props}>{inner}</div>;
}
