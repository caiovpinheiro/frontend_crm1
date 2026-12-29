/** Pessoa da ligação, como o discador e o painel da ligação mostram. */
export type CallPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  company: string | null;
};

/**
 * O softphone guarda só o número. Quando a ligação sai do discador, o contato escolhido fica
 * aqui para o painel mostrar o nome na hora, sem nova busca.
 */
let last: { e164: string; person: CallPerson } | null = null;

export function rememberCallTarget(e164: string, person: CallPerson | null): void {
  last = person ? { e164, person } : null;
}

export function recallCallTarget(e164: string | null | undefined): CallPerson | null {
  return e164 && last?.e164 === e164 ? last.person : null;
}
