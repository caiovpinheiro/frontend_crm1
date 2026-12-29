"use client";

import { useState } from "react";
import {
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconMail,
  IconMessage,
  IconSparkles,
  IconUser,
  IconWorld,
} from "@tabler/icons-react";

import { avatarInitials, hashSeed } from "@/lib/avatar";
import { stripNameTitleD4 } from "./format";
import { cn, resolveContactAvatarDisplayUrl } from "@/lib/utils";

/**
 * K02 — escala de avatar da D4:
 * - `md` 44 px: lista de conversas e cabeçalho de chat (Inbox, fila do Flow, painel);
 * - `sm` 36 px: dentro de card ou linha de negócio (Kanban, Lista);
 * - `xs` 24 px: só pessoas secundárias (responsável, autor de nota);
 * - `lg` 56 px: ficha do contato.
 */
export type D4AvatarSize = "xs" | "sm" | "md" | "lg";

export type D4Channel = "whatsapp" | "instagram" | "email" | "webchat";

export const D4_CHANNEL_LABEL: Record<D4Channel, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  email: "E-mail",
  webchat: "Chat do site",
};

const CHANNEL_ICON = {
  whatsapp: IconBrandWhatsapp,
  instagram: IconBrandInstagram,
  email: IconMail,
  webchat: IconWorld,
} as const;

/** A D4 tem 8 cores de avatar (`--avatar-1` a `--avatar-8`); 0 é o da IA. */
export function d4AvatarColor(seed: string): number {
  return (hashSeed(seed) % 8) + 1;
}

/**
 * Canal em minúsculo ("WHATSAPP" do board → "whatsapp"): o CSS e os ícones só
 * conhecem as chaves minúsculas.
 */
export function normalizeD4Channel(channel: string): string {
  return channel.trim().toLowerCase();
}

/** K01 — selo do canal: ícone branco sobre a cor da marca. */
export function D4ChannelIcon({
  channel,
  className,
  label = true,
}: {
  channel: D4Channel | string;
  className?: string;
  /** Rótulo para leitor de tela. Desligue quando o texto ao lado já diz o canal. */
  label?: boolean;
}) {
  const key = normalizeD4Channel(channel);
  const Icon = CHANNEL_ICON[key as D4Channel] ?? IconMessage;
  const text = D4_CHANNEL_LABEL[key as D4Channel] ?? channel;
  return (
    <span className={cn("d4-channel", className)} data-d4-channel={key}>
      <Icon aria-hidden="true" stroke={2} />
      {label ? <span className="d4-sr">{text}</span> : null}
    </span>
  );
}

/**
 * Selo do canal com o nome. `pill` (padrão, protótipo `chan(c, true)` do cabeçalho da
 * conversa): pílula clara com o ícone na cor da marca. `logo` (protótipo `b-chan` da
 * ficha e da lista de negócios): selo redondo de 22 px na cor da marca + o nome.
 */
export function D4ChannelChip({
  channel,
  className,
  variant = "pill",
}: {
  channel: D4Channel | string;
  className?: string;
  variant?: "pill" | "logo";
}) {
  const key = normalizeD4Channel(channel);
  const Icon = CHANNEL_ICON[key as D4Channel] ?? IconMessage;
  const text = D4_CHANNEL_LABEL[key as D4Channel] ?? channel;
  return (
    <span
      className={cn("d4-channel-chip", className)}
      data-d4-channel={key}
      data-variant={variant === "logo" ? "logo" : undefined}
    >
      <Icon aria-hidden="true" stroke={2} />
      <span>{text}</span>
    </span>
  );
}

interface D4AvatarProps {
  name?: string | null;
  /**
   * Semente da cor; por padrão, o nome. Pessoa da equipe (usuário do CRM): NÃO
   * passe, porque o nome é o único dado que toda tela tem e a cor precisa ser a
   * mesma em todas. Contato, empresa, e-mail, ligação e grupo passam o próprio id.
   */
  seed?: string | null;
  imageUrl?: string | null;
  size?: D4AvatarSize;
  /** K01: canal do contato como ícone no canto, em todo avatar de contato. */
  channel?: D4Channel | string | null;
  presence?: "online" | "away" | "offline" | null;
  /** Avatar da IA (cor própria e ícone). */
  bot?: boolean;
  /** Quadrado só na tela de Empresas (K14). */
  shape?: "circle" | "square";
  /** Nome para leitor de tela. Desligue quando o texto ao lado já diz quem é. */
  srLabel?: boolean;
  className?: string;
}

export function D4Avatar({
  name,
  seed,
  imageUrl,
  size = "md",
  channel,
  presence,
  bot = false,
  shape = "circle",
  srLabel = true,
  className,
}: D4AvatarProps) {
  const label = srLabel ? (name ?? "") : "";
  const av = bot ? 0 : d4AvatarColor(seed ?? name ?? "?");
  // Foto que falha (arquivo apagado, link expirado do Meta) cai nas iniciais
  // em vez do ícone de imagem quebrada. Fotos do Meta passam pelo proxy do CRM.
  const src = resolveContactAvatarDisplayUrl(imageUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;
  const body = (
    <span
      className={cn("d4-avatar", !channel && className)}
      data-av={av}
      data-size={size}
      data-shape={shape === "square" ? "square" : undefined}
      aria-hidden="true"
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} />
      ) : bot ? (
        <IconSparkles stroke={2} />
      ) : name ? (
        avatarInitials(stripNameTitleD4(name)).slice(0, 2).toUpperCase()
      ) : (
        <IconUser stroke={2} />
      )}
      {presence ? <span className="d4-presence" data-status={presence} /> : null}
    </span>
  );
  if (!channel) return label ? <>{body}<span className="d4-sr">{label}</span></> : body;
  return (
    <span className={cn("d4-avc", className)}>
      {body}
      <D4ChannelIcon channel={channel} label={false} />
      {label ? (
        <span className="d4-sr">
          {label} · {D4_CHANNEL_LABEL[normalizeD4Channel(channel) as D4Channel] ?? channel}
        </span>
      ) : null}
    </span>
  );
}
