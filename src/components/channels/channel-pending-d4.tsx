"use client";

import { D4Checkbox, D4Field, D4Input, D4Select } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";

/* Campos do protótipo que o servidor não guarda: o modelo Channel (backend, prisma/schema.prisma)
   não tem equipe nem saudação, e POST/PUT /api/channels não aceitam esses campos. */
const PENDING_TEAM = "Dado pendente: o Bwipo ainda não guarda uma equipe padrão por canal.";
const PENDING_GREETING = "Dado pendente: o Bwipo ainda não guarda uma saudação por canal.";

/** "Equipe padrão" desligada, com o selo. */
export function ChannelTeamPendingD4({ id, hint }: { id: string; hint?: string }) {
  return (
    <D4Field
      id={id}
      disabled
      hint={hint}
      label={
        <>
          Equipe padrão <D4PendingBadge title={PENDING_TEAM} />
        </>
      }
    >
      <D4Select id={id} options={[]} placeholder="Escolha a equipe" disabled className="w-full" />
    </D4Field>
  );
}

/** "Saudação automática" desligada, com o selo. */
export function ChannelGreetingPendingD4() {
  return (
    <D4Checkbox
      className="d4-cj-greet"
      disabled
      checked={false}
      readOnly
      label={
        <>
          Saudação automática <D4PendingBadge title={PENDING_GREETING} />
        </>
      }
      description="Enviaria uma mensagem de boas-vindas na primeira mensagem do contato."
    />
  );
}

/** Conta do canal (número, perfil, página ou site): o Bwipo preenche na conexão, então aqui fica só para leitura. */
export function ChannelAccountD4({ id, label, hint }: { id: string; label: string; hint: string }) {
  return (
    <D4Field id={id} label={label} hint={hint} disabled>
      <D4Input value="" readOnly disabled placeholder="Preenchido ao conectar" />
    </D4Field>
  );
}
