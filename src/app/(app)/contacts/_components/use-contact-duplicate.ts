"use client";

import { useCallback, useRef, useState } from "react";

import { fetchContacts, type ContactListItemDto } from "@/features/directory-v2/api";
import { emailKey, phoneForms, phoneQueries, samePhone } from "@/lib/contact-duplicate";

export type DuplicateField = "phone" | "email";
type Outcome = { found: ContactListItemDto | null; failed: boolean };
type Checked = Outcome & { key: string };

const NONE: Outcome = { found: null, failed: false };
/** Salvar espera a conferência em andamento só até aqui: ela avisa, não segura. */
const SUBMIT_WAIT_MS = 2500;

const keyOf = (field: DuplicateField, value: string) =>
  field === "phone" ? (phoneForms(value)[0] ?? "") : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailKey(value)) ? emailKey(value) : "";

async function lookup(field: DuplicateField, value: string): Promise<ContactListItemDto | null> {
  if (field === "email") {
    const page = await fetchContacts({ email: emailKey(value), perPage: 5 });
    return page.items.find((c) => emailKey(c.email) === emailKey(value)) ?? null;
  }
  const pages = await Promise.all(phoneQueries(value).map((phone) => fetchContacts({ phone, perPage: 10 })));
  return pages.flatMap((p) => p.items).find((c) => samePhone(value, c.phone)) ?? null;
}

/**
 * Procura contato com o mesmo telefone ou e-mail (Novo contato, nova interface).
 * `check` roda ao sair do campo; `settle`, no salvar, para o que ainda não foi
 * conferido. Falha na consulta nunca vira "não há repetido" nem impede salvar.
 */
export function useContactDuplicate(phone: string, email: string) {
  const [results, setResults] = useState<Partial<Record<DuplicateField, Checked>>>({});
  const running = useRef(new Map<string, Promise<Outcome>>());

  const check = useCallback((field: DuplicateField, value: string): Promise<Outcome> => {
    const key = keyOf(field, value);
    if (!key) return Promise.resolve(NONE);
    const id = `${field}:${key}`;
    const known = running.current.get(id);
    if (known) return known;
    const promise = lookup(field, value).then(
      (found): Outcome => ({ found, failed: false }),
      (): Outcome => {
        // Falhou: sair do campo de novo tenta outra vez.
        running.current.delete(id);
        return { found: null, failed: true };
      },
    );
    running.current.set(id, promise);
    void promise.then((o) => setResults((prev) => ({ ...prev, [field]: { ...o, key } })));
    return promise;
  }, []);

  const current = (field: DuplicateField, value: string) => {
    const r = results[field];
    return r && r.key === keyOf(field, value) ? r : null;
  };
  const byPhone = current("phone", phone);
  const byEmail = current("email", email);
  const match = byPhone?.found
    ? { field: "phone" as const, contact: byPhone.found }
    : byEmail?.found
      ? { field: "email" as const, contact: byEmail.found }
      : null;

  /** Resultado para os valores atuais; `true` = achou repetido. */
  const settle = async (): Promise<boolean> => {
    // O que já falhou não é tentado de novo aqui: salvar não espera duas vezes.
    const todo = [byPhone?.failed ? NONE : check("phone", phone), byEmail?.failed ? NONE : check("email", email)];
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), SUBMIT_WAIT_MS));
    const all = await Promise.race([Promise.all(todo), timeout]);
    return !!all?.some((o) => o.found);
  };

  const reset = useCallback(() => {
    running.current.clear();
    setResults({});
  }, []);

  return { match, failed: !match && !!(byPhone?.failed || byEmail?.failed), check, settle, reset };
}
