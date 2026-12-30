"use client";

/**
 * Miolo da janela "Redistribuir a fila de <pessoa>" na D4 (protótipo d4-dist.js `redisDlg`).
 * Só desenho e textos: a escolha, a regra e o envio são de `redistribute-dialog.tsx`.
 */
import type { ReactNode } from "react";
import { IconSearch } from "@tabler/icons-react";

import { classifyPresence } from "@/features/distribution/derive";
import {
  BLOCK_REASON_LABELS,
  type DistributionResponsibleDto,
  type RedistributeMode,
  type RedistributeQueueScope,
} from "@/features/distribution/types";

import { PersonAvatar, displayName, num } from "./dist-parts";

const PRESENCE = { ONLINE: "Online", AWAY: "Ausente", INACTIVE: "Inativo", OFFLINE: "Offline" } as const;

/** "1 conversa", "3 conversas". */
export const conversas = (n: number) => `${num(n)} ${n === 1 ? "conversa" : "conversas"}`;

function situation(c: DistributionResponsibleDto): string {
  if (c.eligible) return "Elegível";
  const first = c.blockedReasons[0];
  return first ? BLOCK_REASON_LABELS[first] : PRESENCE[classifyPresence(c)];
}

function Choice({ name, checked, onSelect, title, hint }: { name: string; checked: boolean; onSelect: () => void; title: ReactNode; hint?: string }) {
  return (
    <label className="d4-dist-chk">
      <input type="radio" className="d4-check" name={name} checked={checked} onChange={onSelect} />
      <span>
        {title}
        {hint ? <span className="d4-meta">{hint}</span> : null}
      </span>
    </label>
  );
}

export function RedistributeD4({
  source,
  onlineCount,
  mode,
  setMode,
  queueScope,
  setQueueScope,
  candidates,
  search,
  setSearch,
  selectedIds,
  toggleRecipient,
}: {
  source: DistributionResponsibleDto;
  onlineCount: number;
  mode: RedistributeMode;
  setMode: (m: RedistributeMode) => void;
  queueScope: RedistributeQueueScope;
  setQueueScope: (s: RedistributeQueueScope) => void;
  candidates: DistributionResponsibleDto[];
  search: string;
  setSearch: (v: string) => void;
  selectedIds: string[];
  toggleRecipient: (id: string) => void;
}) {
  return (
    <div className="d4-dist-fb">
      <fieldset className="d4-dist-fs">
        <legend>Para onde vão as conversas</legend>
        <Choice
          name="mode"
          checked={mode === "equal"}
          onSelect={() => setMode("equal")}
          title="Dividir igualmente entre quem pode receber"
          hint={
            onlineCount > 0
              ? `Só entre quem está online: ${num(onlineCount)} ${onlineCount === 1 ? "consultor" : "consultores"} agora.`
              : "Nenhum consultor online agora."
          }
        />
        <Choice
          name="mode"
          checked={mode === "specific"}
          onSelect={() => setMode("specific")}
          title="Para pessoas que eu escolher"
          hint="As conversas são divididas entre elas, uma de cada vez."
        />
        <Choice
          name="mode"
          checked={mode === "to_pending"}
          onSelect={() => setMode("to_pending")}
          title="Devolver para a fila de espera"
          hint="Ficam sem responsável até um consultor ficar online."
        />
      </fieldset>

      {mode === "specific" ? (
        <fieldset className="d4-dist-fs">
          <legend>Pessoas</legend>
          <label className="d4-search">
            <IconSearch aria-hidden />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar consultor" aria-label="Buscar consultor" />
          </label>
          {candidates.length === 0 ? (
            <p className="d4-meta">Nenhum consultor encontrado.</p>
          ) : (
            <ul className="d4-dist-pick" aria-label="Consultores">
              {candidates.map((c) => (
                <li key={c.userId}>
                  <label className="d4-dist-pickr">
                    <input type="checkbox" className="d4-check" checked={selectedIds.includes(c.userId)} onChange={() => toggleRecipient(c.userId)} />
                    <PersonAvatar r={c} size="sm" />
                    <span className="d4-dist-whon">
                      <strong>{displayName(c)}</strong>
                      <span className="d4-meta">
                        {situation(c)} · fila {c.queueCount}/{c.queueLimit}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {selectedIds.length > 0 ? (
            <p className="d4-meta" role="status">
              {selectedIds.length === 1 ? "1 pessoa escolhida" : `${num(selectedIds.length)} pessoas escolhidas`}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <fieldset className="d4-dist-fs">
        <legend>Quais conversas</legend>
        <Choice name="queueScope" checked={queueScope === "all"} onSelect={() => setQueueScope("all")} title={`Toda a fila (${num(source.queueCount)})`} />
        <Choice
          name="queueScope"
          checked={queueScope === "entrada"}
          onSelect={() => setQueueScope("entrada")}
          title="Só as que ainda não foram respondidas"
        />
        <Choice
          name="queueScope"
          checked={queueScope === "aguardando"}
          onSelect={() => setQueueScope("aguardando")}
          title="Só as que aguardam resposta"
          hint="Já foram respondidas, e o cliente falou por último."
        />
      </fieldset>
    </div>
  );
}
