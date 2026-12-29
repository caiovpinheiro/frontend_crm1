"use client";

/**
 * Botão "Discar" da tela de Ligações na nova interface, com a janela do discador. Liga a tela
 * (`dialer-view-d4.tsx`) aos dados do CRM e ao softphone de sempre. A trava contra discagem
 * dupla é do softphone (`moduleDialAttempt`); aqui o botão só mostra que o pedido já saiu.
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { IconPhone } from "@tabler/icons-react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { fetchContacts } from "@/features/directory-v2/api";

import { getMyCredentialsOrNull, listCalls } from "../api/extensions";
import type { CallRecord } from "../api/types";
import { useSoftphone } from "../hooks/use-softphone";
import { rememberCallTarget } from "../lib/call-target";
import { parseSavedNumber } from "../lib/dial-number";
import { CALL_END_ATTR } from "./call-dock-d4";
import { DialerViewD4, type DialPerson } from "./dialer-view-d4";

const SEARCH_WAIT_MS = 300;
/** A checagem do microfone não avisa quando termina; depois disto o botão volta. */
const PENDING_MS = 5000;

export function DialButtonD4({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = React.useState(false);
  const started = React.useCallback(() => {
    setOpen(false);
    // A janela devolve o foco ao "Discar" ao fechar; como no protótipo, ele vai para o painel.
    window.setTimeout(() => document.querySelector<HTMLElement>(`[${CALL_END_ATTR}]`)?.focus(), 60);
  }, []);
  return (
    <>
      <button
        type="button"
        className="d4-btn d4-tk-new"
        data-d4-cta
        disabled={!enabled}
        // Desligado: a própria página diz o motivo (telefonia não habilitada) ou está carregando.
        onClick={() => setOpen(true)}
      >
        <IconPhone aria-hidden />
        <span>Discar</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <Dialer onStarted={started} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Dialer({ onStarted }: { onStarted: () => void }) {
  const softphone = useSoftphone();
  const { status, error } = softphone;
  const [attempt, setAttempt] = React.useState<{ error: string | null } | null>(null);
  const [query, setQuery] = React.useState("");

  // Mesma chave do painel global: a resposta já está em memória.
  const credentials = useQuery({
    queryKey: ["softphone", "credentials"],
    queryFn: getMyCredentialsOrNull,
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const recents = useQuery({
    queryKey: ["calls", "dialer-recents"],
    queryFn: () => listCalls({ perPage: 30 }),
    retry: false,
    staleTime: 60 * 1000,
  });
  const search = useContactSearch(query);

  const inCall = status === "call_ringing" || status === "call_active" || status === "call_held";
  React.useEffect(() => {
    if (attempt && inCall) onStarted();
  }, [attempt, inCall, onStarted]);
  React.useEffect(() => {
    if (!attempt) return;
    const t = window.setTimeout(() => setAttempt(null), PENDING_MS);
    return () => window.clearTimeout(t);
  }, [attempt]);

  let blocked: string | null = null;
  if (inCall && !attempt) {
    blocked =
      status === "call_ringing" && softphone.callDirection === "inbound"
        ? "Uma ligação está tocando. Feche esta janela para atender."
        : "Você já está em uma ligação. Encerre antes de discar de novo.";
  } else if (credentials.isError) blocked = "Não foi possível conferir o seu ramal. Recarregue a página e tente de novo.";
  else if (credentials.data === null) blocked = "Você ainda não tem um ramal. Peça a quem cuida da telefonia para ativar o seu em Widgets.";
  else if (status === "error") blocked = "O seu ramal não conectou. Recarregue a página e tente de novo.";
  else if (!credentials.data || status === "connecting" || status === "disconnected") blocked = "Conectando o seu ramal…";

  return (
    <DialerViewD4
      extension={credentials.data?.authUser ?? null}
      blocked={blocked}
      // Mensagem nova do softphone (microfone negado, por exemplo) = a tentativa acabou.
      pending={attempt !== null && error === attempt.error}
      recents={recentPeople(recents.data?.calls ?? [])}
      matches={search.matches}
      searchFailed={search.failed}
      onQueryChange={setQuery}
      onDial={(number, person) => {
        rememberCallTarget(number.e164, person);
        setAttempt({ error });
        softphone.dial(number.e164, person ? { contactId: person.id } : undefined);
      }}
    />
  );
}

/** As três últimas pessoas do histórico, sem repetir. Sem permissão ou com erro, a lista some. */
export function recentPeople(calls: CallRecord[]): DialPerson[] {
  const people = new Map<string, DialPerson>();
  for (const { contact, phone } of calls) {
    if (!contact?.name || people.has(contact.id)) continue;
    const number = parseSavedNumber(contact.phone) ?? parseSavedNumber(phone);
    if (!number) continue;
    people.set(contact.id, { id: contact.id, name: contact.name, avatarUrl: contact.avatarUrl ?? null, company: null, number });
    if (people.size === 3) break;
  }
  return [...people.values()];
}

function useContactSearch(query: string): { matches: DialPerson[] | null; failed: boolean } {
  const [settled, setSettled] = React.useState("");
  const text = query.trim();
  // Número com máscara: a busca do servidor compara só os dígitos.
  const term = /\p{L}/u.test(text) ? text : text.replace(/\D/g, "");
  React.useEffect(() => {
    const t = window.setTimeout(() => setSettled(term), SEARCH_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [term]);
  const enough = (s: string) => s.length >= (/^\d+$/.test(s) ? 3 : 2);
  const q = useQuery({
    queryKey: ["softphone", "dialer-contacts", settled],
    queryFn: () => fetchContacts({ search: settled, perPage: 4 }),
    enabled: enough(settled),
    retry: false,
    staleTime: 30 * 1000,
  });
  if (!enough(term)) return { matches: [], failed: false };
  if (settled !== term || !q.data) return { matches: null, failed: settled === term && q.isError };
  return {
    matches: q.data.items.map((c) => ({
      id: c.id,
      name: c.name,
      avatarUrl: c.avatarUrl ?? null,
      company: c.company?.name ?? null,
      number: parseSavedNumber(c.phone),
    })),
    failed: false,
  };
}
