"use client";

import * as React from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCopy,
  IconDots,
  IconMessageCircle,
  IconPlug,
  IconPlus,
  IconQrcode,
  IconRefresh,
  IconSend,
  IconSettings,
  IconTrash,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Badge, D4Callout, D4Menu, D4SettingsCard, D4State, type D4MenuItem } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4SeeIn } from "@/components/crm/d4/d4-see-in";
import { formatPhoneText } from "@/components/crm/d4/d4-field-format";
import { copySharedPhone } from "@/components/crm/message-bubble/shared-contact-card";
import type { ApiChannel } from "@/components/channels/types";

const GREETING = "Saudação automática";
/** Fatos do cartão do protótipo que a lista de canais da API ainda não traz. */
const PENDING_FACTS: { label: string; why: string }[] = [
  { label: "Conversas abertas", why: "a lista de canais não traz a contagem de conversas abertas por canal." },
  { label: "Equipe padrão", why: "o Bwipo ainda não guarda uma equipe padrão por canal." },
  // No webchat a saudação existe: fica no Configurar do canal (`webchat-config-panel.tsx`).
  { label: GREETING, why: "o Bwipo ainda não guarda uma saudação por canal." },
];

/** Cor do ícone por canal (d4-pieces.css `[data-d4-channel]`, como o `data-channel` do protótipo). */
const CHANNEL_KEY: Record<string, string> = {
  WHATSAPP: "whatsapp",
  INSTAGRAM: "instagram",
  FACEBOOK: "instagram",
  EMAIL: "email",
  WEBCHAT: "webchat",
};

/** Identificador escrito no cartão (só o telefone). É o único valor que "Copiar identificador" copia. */
const shownId = (c: ApiChannel) => (c.phoneNumber ? (formatPhoneText(c.phoneNumber) ?? c.phoneNumber) : null);

const isDown = (c: ApiChannel) => c.status === "DISCONNECTED" || c.status === "FAILED";
/** Só o WhatsApp por QR Code conecta lendo o código. */
const byQr = (c: ApiChannel) => c.provider === "BAILEYS_MD";
/** Instagram e Facebook: o servidor não barra as mensagens de um canal desconectado. */
const stillReceives = (c: ApiChannel) => c.type === "INSTAGRAM" || c.type === "FACEBOOK";

/** WhatsApp e Webchat desconectados não recebem (backend: `lib/meta-webhook/handler.ts` inboundPaused, sessão do QR fechada e `lib/webchat/session.ts`). */
const stopsReceiving = (c: ApiChannel) => c.type === "WHATSAPP" || c.type === "WEBCHAT";

/**
 * Canais na nova interface (protótipo d4-s2.js `channelsHtml` / `chCard`): um
 * cartão "Canais" com "N de M canais conectados", Atualizar e Adicionar canal;
 * o aviso do primeiro canal fora do ar; os canais em cartões azulados de duas
 * colunas com Reconectar, Configurar e ⋯. Os fatos que a API não traz aparecem
 * como "Dado pendente".
 */
export function ChannelsCardsD4({
  all,
  channels,
  toolbar,
  typeLabel,
  typeIcon,
  statusLabel,
  pendingId,
  refreshing,
  onRefresh,
  onAdd,
  onClearFilters,
  onConnect,
  onQr,
  onConfigure,
  onDisconnect,
  onDelete,
}: {
  /** Todos os canais (contagem e aviso). */
  all: ApiChannel[];
  /** Os canais depois da busca e do Filtrar. */
  channels: ApiChannel[];
  /** Busca e Filtrar, dentro do cartão. */
  toolbar?: React.ReactNode;
  typeLabel: Record<string, string>;
  typeIcon: Record<string, React.ReactNode>;
  statusLabel: Record<string, string>;
  /** Canal com ação em andamento (conectar, desconectar ou excluir). */
  pendingId: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onAdd: () => void;
  onClearFilters: () => void;
  onConnect: (ch: ApiChannel) => void;
  onQr: (ch: ApiChannel) => void;
  onConfigure: (ch: ApiChannel) => void;
  onDisconnect: (ch: ApiChannel) => void;
  onDelete: (ch: ApiChannel) => void;
}) {
  const on = all.filter((c) => c.status === "CONNECTED").length;
  const down = all.find(isDown);
  const meta = all.length
    ? `${on} de ${all.length} ${all.length === 1 ? "canal conectado" : "canais conectados"}`
    : "Nenhum canal ainda";

  return (
    <D4SettingsCard
      className="d4-cj-chcard"
      icon={IconMessageCircle}
      title="Canais"
      meta={meta}
      actions={
        <>
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-btn-icon"
              data-variant="ghost"
              aria-label="Atualizar Canais"
              title="Atualizar"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <IconRefresh aria-hidden />
            </button>
          </D4Tip>
          <button type="button" className="d4-btn d4-btn-primary" onClick={onAdd}>
            <IconPlus aria-hidden />
            Adicionar canal
          </button>
        </>
      }
      foot={
        <p className="d4-meta">
          Cada canal entrega as conversas para a equipe padrão. A distribuição entre as pessoas fica em{" "}
          <Link className="d4-link" href="/widgets/distribution">
            Distribuição
          </Link>
          .
        </p>
      }
    >
      {down ? (
        <D4Callout
          tone="warning"
          icon={IconPlug}
          title={`${down.name} desconectado`}
          actions={
            <button
              type="button"
              className="d4-btn d4-btn-sm"
              onClick={() => onConnect(down)}
              disabled={pendingId === down.id}
            >
              <IconRefresh aria-hidden />
              Reconectar<span className="d4-sr"> {down.name}</span>
            </button>
          }
        >
          {stillReceives(down)
            ? "Conecte de novo para o canal voltar ao normal."
            : "Enquanto isso, a Inbox não recebe mensagens deste canal."}
        </D4Callout>
      ) : null}
      {toolbar ? <div className="d4-cj-cardbar">{toolbar}</div> : null}
      {all.length === 0 ? (
        <D4State
          kind="empty"
          icon={IconMessageCircle}
          title="Nenhum canal conectado"
          text="Conecte o WhatsApp, o Instagram ou o e-mail para as conversas chegarem na Inbox."
          actions={
            <button type="button" className="d4-btn d4-btn-primary" onClick={onAdd}>
              <IconPlus aria-hidden />
              Adicionar canal
            </button>
          }
        />
      ) : channels.length === 0 ? (
        <D4State
          kind="noresults"
          title="Nenhum canal encontrado"
          text="Nenhum canal corresponde à busca ou ao filtro."
          onClear={onClearFilters}
          clearLabel="Limpar filtros"
        />
      ) : (
        <ul className="d4-cj-chs" aria-label="Canais">
          {channels.map((ch) => {
            const connected = ch.status === "CONNECTED";
            const off = isDown(ch);
            const qr = ch.status === "QR_READY" || ch.status === "CONNECTING";
            const busy = pendingId === ch.id;
            const id = shownId(ch);
            const items: D4MenuItem[] = [
              { label: "Enviar mensagem de teste", icon: IconSend, disabled: true, pending: "o envio de uma mensagem de teste por aqui ainda não existe." },
              {
                label: "Copiar identificador",
                icon: IconCopy,
                disabled: !id,
                description: id ? undefined : "Este canal não mostra um identificador",
                onSelect: () => {
                  if (id) copySharedPhone(id);
                },
              },
              ...(connected
                ? [
                    {
                      label: "Desconectar",
                      description: stopsReceiving(ch) ? "Para de receber mensagens" : undefined,
                      icon: IconPlug,
                      tone: "danger" as const,
                      onSelect: () => onDisconnect(ch),
                    },
                  ]
                : []),
              { label: "Excluir canal", icon: IconTrash, tone: "danger" as const, onSelect: () => onDelete(ch) },
            ];
            const type = typeLabel[ch.type] ?? ch.type;
            return (
              <li key={ch.id} className="d4-cj-ch" data-state={connected ? "on" : "off"}>
                <div className="d4-cj-ch-top">
                  <span className="d4-cj-ch-ic" data-d4-channel={CHANNEL_KEY[ch.type]} aria-hidden>
                    {typeIcon[ch.type]}
                  </span>
                  <div className="d4-cj-ch-t">
                    <h3 className="d4-cj-ch-name">{ch.name}</h3>
                    <p className="d4-meta">
                      {type}
                      {id ? ` · ${id}` : ""}
                    </p>
                  </div>
                  <D4Badge
                    tone={connected ? "success" : off ? "danger" : qr ? "warning" : "neutral"}
                    icon={connected ? <IconCircleCheck aria-hidden /> : off ? <IconPlug aria-hidden /> : undefined}
                  >
                    {statusLabel[ch.status] ?? ch.status}
                  </D4Badge>
                </div>
                {off ? (
                  <p className="d4-cj-ch-warn">
                    <IconAlertTriangle aria-hidden />
                    <span>
                      {stillReceives(ch)
                        ? "Canal desconectado. Conecte de novo para ele voltar ao normal."
                        : "Canal desconectado. Mensagens novas não chegam e os envios falham."}
                    </span>
                  </p>
                ) : (
                  <dl className="d4-ag-stats d4-cj-ch-facts">
                    {PENDING_FACTS.map((f) => {
                      const seeIn = f.label === GREETING && ch.type === "WEBCHAT";
                      return (
                        <div key={f.label}>
                          <dt>
                            {f.label}
                            {seeIn ? null : (
                              <>
                                {" "}
                                <D4PendingBadge title={`Dado pendente: ${f.why}`} />
                              </>
                            )}
                          </dt>
                          <dd>{seeIn ? <D4SeeIn screen="Configurar" onSelect={() => onConfigure(ch)} /> : "—"}</dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
                <div className="d4-cj-ch-act">
                  {off ? (
                    <button type="button" className="d4-btn d4-btn-primary" onClick={() => onConnect(ch)} disabled={busy}>
                      {byQr(ch) ? <IconQrcode aria-hidden /> : <IconRefresh aria-hidden />}
                      Reconectar<span className="d4-sr"> {ch.name}</span>
                    </button>
                  ) : null}
                  {qr ? (
                    <button type="button" className="d4-btn d4-btn-primary" onClick={() => onQr(ch)}>
                      <IconQrcode aria-hidden />
                      Ver QR<span className="d4-sr"> de {ch.name}</span>
                    </button>
                  ) : null}
                  <button type="button" className="d4-btn d4-cj-btn-soft" onClick={() => onConfigure(ch)}>
                    <IconSettings aria-hidden />
                    Configurar<span className="d4-sr"> {ch.name}</span>
                  </button>
                  <D4Menu
                    className="d4-cj-ch-more"
                    icon={IconDots}
                    label={`Mais ações de ${ch.name}`}
                    menuLabel={`Ações de ${ch.name}`}
                    items={items}
                    align="end"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </D4SettingsCard>
  );
}
