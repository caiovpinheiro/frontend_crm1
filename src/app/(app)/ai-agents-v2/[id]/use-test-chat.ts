"use client";

/**
 * Conversa de teste do agente: contato e modelo escolhidos, mensagens e envio.
 * Sem visual. A interface atual usa dentro do painel; na D4 fica na página,
 * para a conversa não se perder ao esconder o teste ou trocar de aba.
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { apiFetch, parseApiResponse } from "@/lib/api";

import type { ChatTurn, TestResult } from "./client-page";

type TestContact = { id: string; name: string | null; phone?: string | null; email?: string | null };

type TestAgentFn = (
  id: string,
  userMessage: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  contactId?: string,
  stage?: TestResult["stage"],
  themeId?: string | null,
  model?: string,
) => Promise<TestResult>;

export function useTestChat({
  agentId,
  dirty,
  contacts,
  onSave,
  testAgent,
}: {
  agentId: string;
  dirty: boolean;
  contacts?: TestContact[];
  onSave: () => Promise<void>;
  testAgent: TestAgentFn;
}) {
  const [turns, setTurns] = React.useState<ChatTurn[]>([]);
  const [testing, setTesting] = React.useState(false);
  const [contactId, setContactId] = React.useState<string>("");
  const [contactSearch, setContactSearch] = React.useState("");
  const [debouncedContactSearch, setDebouncedContactSearch] = React.useState("");
  const [testStage, setTestStage] = React.useState<TestResult["stage"]>("idle");
  /** Outro modelo só no teste (vazio = o do agente). */
  const [model, setModel] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedContactSearch(contactSearch.trim()), 300);
    return () => clearTimeout(t);
  }, [contactSearch]);

  const contactsQuery = useQuery({
    queryKey: ["ai-agents-v2-test-contacts", debouncedContactSearch],
    queryFn: async () => {
      const res = await apiFetch(`/api/contacts?search=${encodeURIComponent(debouncedContactSearch)}&perPage=20`);
      return parseApiResponse<{ items: Array<{ id: string; name: string | null; phone: string | null; email: string | null }> }>(
        res,
        "Erro ao buscar contatos.",
      );
    },
    enabled: debouncedContactSearch.length >= 2,
    staleTime: 60_000,
  });

  const selectedContact = React.useMemo(() => {
    if (!contactId) return null;
    return (
      (contacts ?? []).find((c) => c.id === contactId) ??
      contactsQuery.data?.items.find((c) => c.id === contactId) ??
      null
    );
  }, [contactId, contacts, contactsQuery.data]);

  const contactOptions = React.useMemo(() => {
    const generic = { value: "", label: "Contato genérico" };
    const searched = (contactsQuery.data?.items ?? []).map((c) => ({
      value: c.id,
      label: c.name || c.phone || c.email || c.id,
      sub: c.phone || c.email || undefined,
    }));
    const selectedOption = selectedContact
      ? {
          value: selectedContact.id,
          label: selectedContact.name || selectedContact.phone || selectedContact.email || selectedContact.id,
          sub: selectedContact.phone || selectedContact.email || undefined,
        }
      : undefined;
    const options: Array<{ value: string; label: string; sub?: string }> = [generic];
    if (selectedOption && !searched.some((s) => s.value === selectedOption.value)) {
      options.push(selectedOption);
    }
    options.push(...searched);
    return options;
  }, [contactsQuery.data, selectedContact]);

  /** Envia como o cliente; `onAccepted` roda depois de salvar o rascunho (para limpar o campo). */
  const send = async (raw: string, onAccepted?: () => void) => {
    const text = raw.trim();
    if (!text) return;
    if (dirty) await onSave();
    const turnId = `t_${Date.now()}`;
    const history: Array<{ role: "user" | "assistant"; content: string }> = [];
    for (const t of turns) {
      history.push({ role: "user", content: t.userMessage });
      // Com botões, o histórico leva a marca "[Botões: …]", como na conversa real.
      const agentText = [t.result?.interactive?.displayContent ?? t.result?.reply, t.result?.materialText]
        .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
        .join("\n\n");
      if (agentText) history.push({ role: "assistant", content: agentText });
    }
    setTurns((prev) => [...prev, { id: turnId, userMessage: text }]);
    onAccepted?.();
    setTesting(true);
    try {
      const lastThemeId = [...turns].reverse().find((t) => t.result?.themeId)?.result?.themeId ?? null;
      const r = await testAgent(agentId, text, history, contactId || undefined, testStage, lastThemeId, model || undefined);
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, result: r } : t)));
      if (r.stage) setTestStage(r.stage);
    } catch (err) {
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, error: err instanceof Error ? err.message : "Erro no teste" } : t)),
      );
    } finally {
      setTesting(false);
    }
  };

  const restart = () => {
    setTurns([]);
    setTestStage("idle");
  };

  return { turns, testing, contactId, setContactId, setContactSearch, contactOptions, model, setModel, send, restart };
}

export type TestChat = ReturnType<typeof useTestChat>;
