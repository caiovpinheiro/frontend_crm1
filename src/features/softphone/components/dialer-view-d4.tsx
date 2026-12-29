"use client";

/**
 * Janela "Discar" da nova interface (protótipo `openDialer`, d4-m3.js). Só apresentação: os
 * dados e a discagem vêm de `dialer-d4.tsx`; a vitrine de peças usa a mesma tela com dados fixos.
 */
import * as React from "react";
import { IconAlertCircle, IconArrowLeft, IconCheck, IconPhone, IconSearch } from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Callout } from "@/components/crm/d4";
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useDialogRequestClose,
} from "@/components/ui/dialog";

import type { CallPerson } from "../lib/call-target";
import { DIAL_FORMAT, dialProblem, parseDialNumber, type DialNumber } from "../lib/dial-number";
import { KeypadD4 } from "./keypad-d4";

/** `number` nulo = contato sem telefone que dê para discar. */
export type DialPerson = CallPerson & { number: DialNumber | null };

const HAS_LETTER = /\p{L}/u;

export type DialerViewD4Props = {
  /** Ramal de saída, dito na descrição. */
  extension: string | null;
  /** Por que não dá para ligar agora; desliga o botão "Ligar". */
  blocked: string | null;
  /** O pedido de ligação já saiu; o botão fica travado. */
  pending: boolean;
  recents: DialPerson[];
  /** Contatos da busca atual; nulo enquanto procura. */
  matches: DialPerson[] | null;
  searchFailed?: boolean;
  onQueryChange: (query: string) => void;
  onDial: (number: DialNumber, person: DialPerson | null) => void;
};

export function DialerViewD4({ extension, blocked, pending, recents, matches, searchFailed, onQueryChange, onDial }: DialerViewD4Props) {
  const id = React.useId();
  const [value, setValue] = React.useState("");
  const [picked, setPicked] = React.useState<DialPerson | null>(null);
  const [invalid, setInvalid] = React.useState(false);
  const callRef = React.useRef<HTMLButtonElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const cancel = useDialogRequestClose();

  const query = value.trim();
  const typed = picked ? null : parseDialNumber(value);
  // Número digitado que já é de um contato: a ligação sai ligada a ele.
  const person = picked ?? (typed ? (matches?.find((m) => m.number?.e164 === typed.e164) ?? null) : null);
  const target = picked?.number ?? typed;
  // Recusa que não se resolve digitando mais aparece na hora; as outras, ao tentar ligar.
  const problem = picked || !query ? null : dialProblem(value);
  const error = invalid ? (problem ?? dialProblem(value)) : problem?.final ? problem : null;
  const showFormat = !error && !typed && !picked;

  const change = (next: string) => {
    setValue(next);
    setPicked(null);
    setInvalid(false);
    onQueryChange(next);
  };
  const pick = (p: DialPerson) => {
    setPicked(p);
    setValue(p.number?.display ?? "");
    setInvalid(false);
    callRef.current?.focus();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (blocked || pending) return;
    if (!target) {
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    onDial(target, person);
  };

  return (
    <>
      <DialogClose />
      <form className="d4-cl-dialer" noValidate onSubmit={submit}>
        <DialogHeader>
          <DialogTitle>Discar</DialogTitle>
          <DialogDescription>
            Busque um contato ou digite o número com DDD.{extension ? ` Saída pelo ramal ${extension}.` : ""}
          </DialogDescription>
        </DialogHeader>
        {blocked ? <D4Callout tone="warning">{blocked}</D4Callout> : null}
        <div className="d4-fld">
          <label className="d4-sr" htmlFor={id}>
            Nome ou número
          </label>
          <div className="d4-cl-dialin">
            <input
              ref={inputRef}
              id={id}
              className="d4-fld-ctl d4-cl-num"
              type="text"
              inputMode="tel"
              autoComplete="off"
              placeholder="Nome ou número"
              value={value}
              aria-invalid={error ? true : undefined}
              aria-describedby={showFormat ? `${id}-fmt` : `${id}-msg`}
              onChange={(e) => change(e.target.value)}
            />
            <button
              type="button"
              className="d4-btn d4-cl-back"
              data-variant="icon"
              aria-label="Apagar último dígito"
              disabled={!value}
              onClick={() => {
                change(value.slice(0, -1));
                inputRef.current?.focus();
              }}
            >
              <IconArrowLeft aria-hidden />
            </button>
          </div>
          <div id={`${id}-msg`} className="d4-cl-dialmsg" aria-live="polite">
            {error ? (
              <p className="d4-fld-err">
                <IconAlertCircle aria-hidden />
                <span>{error.text}</span>
              </p>
            ) : typed ? (
              <p className="d4-fld-hint d4-cl-num">
                Vai ligar para <strong>{typed.display}</strong>
                {person ? ` · ${person.name}` : ""}
              </p>
            ) : null}
          </div>
          {showFormat ? (
            <span id={`${id}-fmt`} className="d4-sr">
              {DIAL_FORMAT}
            </span>
          ) : null}
        </div>
        <div className="d4-cl-dialres" aria-live="polite">
          {picked ? (
            <div className="d4-cl-picked">
              {/* o selo toma o lugar da empresa, como no protótipo */}
              <PersonText person={{ ...picked, company: null }} />
              <D4Badge tone="success" icon={<IconCheck aria-hidden />}>
                Selecionado
              </D4Badge>
            </div>
          ) : query ? (
            <Matches query={query} matches={matches} failed={searchFailed} onPick={pick} />
          ) : (
            <People label="Recentes" people={recents} onPick={pick} />
          )}
        </div>
        <KeypadD4 onKey={(k) => change(value + k)} />
        <DialogFooter>
          <button type="button" className="d4-btn" data-variant="ghost" data-d4-role="cancel" onClick={cancel}>
            Cancelar
          </button>
          <button ref={callRef} type="submit" className="d4-btn d4-cl-callbtn" disabled={!!blocked || pending} aria-busy={pending || undefined}>
            <IconPhone aria-hidden />
            <span>{pending ? "Ligando…" : "Ligar"}</span>
          </button>
        </DialogFooter>
      </form>
    </>
  );
}

function Matches({ query, matches, failed, onPick }: { query: string; matches: DialPerson[] | null; failed?: boolean; onPick: (p: DialPerson) => void }) {
  if (matches?.length) return <People label="Contatos" people={matches} onPick={onPick} />;
  // Só número na tela: sem contato não é problema, a pessoa disca assim mesmo.
  if (!HAS_LETTER.test(query) || query.length < 2) return null;
  return (
    <p className="d4-cl-dialnone">
      <IconSearch aria-hidden />
      <span>
        {failed
          ? "Não foi possível buscar os contatos. Digite o número com DDD para ligar mesmo assim."
          : !matches
            ? "Buscando contatos…"
            : `Nenhum contato com “${query}”. Digite o número com DDD para ligar mesmo assim.`}
      </span>
    </p>
  );
}

function People({ label, people, onPick }: { label: string; people: DialPerson[]; onPick: (p: DialPerson) => void }) {
  if (!people.length) return null;
  return (
    <>
      <p className="d4-cl-diallabel">{label}</p>
      <ul className="d4-cl-diallist">
        {people.map((p) => (
          <li key={p.id}>
            <button type="button" className="d4-cl-dialrow" disabled={!p.number} onClick={() => onPick(p)}>
              <PersonText person={p} />
              {p.number ? <IconPhone aria-hidden /> : null}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function PersonText({ person }: { person: DialPerson }) {
  return (
    <>
      <D4Avatar name={person.name} imageUrl={person.avatarUrl} size="sm" srLabel={false} />
      <span className="d4-cl-dialwho">
        <span className="d4-cl-name">{person.name}</span>
        <span className="d4-cl-meta d4-cl-num">
          {[person.number?.display ?? "Sem telefone para ligar", person.company].filter(Boolean).join(" · ")}
        </span>
      </span>
    </>
  );
}
