"use client";

import { D4Field, D4Input } from "@/components/crm/d4";

/** Conta do canal (número, perfil, página ou site): o Bwipo preenche na conexão, então aqui fica só para leitura. */
export function ChannelAccountD4({ id, label, hint }: { id: string; label: string; hint: string }) {
  return (
    <D4Field id={id} label={label} hint={hint} disabled>
      <D4Input value="" readOnly disabled placeholder="Preenchido ao conectar" />
    </D4Field>
  );
}
