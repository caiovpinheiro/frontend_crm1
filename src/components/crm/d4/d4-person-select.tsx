"use client";

import * as React from "react";
import { IconCircleCheck, IconClockHour4, IconCircleOff, IconUsers } from "@tabler/icons-react";

import { D4Avatar } from "./d4-avatar";
import { D4ChoiceLayer, D4MultiSelect, D4SelectTrigger, useD4Choice } from "./d4-select";
import { D4OptionList, type D4Option } from "./d4-option-list";

/** "Sem responsável" dentro de uma lista múltipla. */
export const D4_NO_PERSON = "__none__";

export type D4Presence = "online" | "away" | "offline";
export interface D4Person {
  id: string;
  name: string;
  imageUrl?: string | null;
  /** Papel (Vendedor, Gerente…). */
  role?: string | null;
  team?: string | null;
  /** Só passe se a tela tem o dado. */
  presence?: D4Presence | null;
  bot?: boolean;
  disabled?: boolean;
}
export interface D4TeamChoice {
  id: string;
  name: string;
  members?: number;
  disabled?: boolean;
}

const PRESENCE: Record<D4Presence, { text: string; Icon: typeof IconCircleCheck }> = {
  online: { text: "Online", Icon: IconCircleCheck },
  away: { text: "Ausente", Icon: IconClockHour4 },
  offline: { text: "Offline", Icon: IconCircleOff },
};

/** Presença com ícone e texto (nunca só a cor). */
function Presence({ value }: { value: D4Presence }) {
  const { text, Icon } = PRESENCE[value];
  return (
    <span className="d4-ps" data-p={value}>
      <Icon aria-hidden />
      {text}
    </span>
  );
}

const memberText = (n: number) => (n === 1 ? "1 membro" : `${n} membros`);

export function d4PersonOptions(people: readonly D4Person[], opts: { noneLabel?: string; groupByTeam?: boolean } = {}): D4Option[] {
  const list: D4Option[] = people.map((p) => ({
    value: p.id,
    label: p.name,
    icon: <D4Avatar name={p.name} imageUrl={p.imageUrl} bot={p.bot} size="sm" srLabel={false} />,
    description: [p.role, opts.groupByTeam ? null : p.team].filter(Boolean).join(" · ") || undefined,
    searchText: [p.name, p.role, p.team].filter(Boolean).join(" "),
    trailing: p.presence ? <Presence value={p.presence} /> : undefined,
    group: opts.groupByTeam ? (p.team ?? "Sem equipe") : undefined,
    disabled: p.disabled,
  }));
  return opts.noneLabel
    ? [{ value: D4_NO_PERSON, label: opts.noneLabel, searchText: opts.noneLabel, icon: <D4Avatar srLabel={false} size="sm" /> }, ...list]
    : list;
}

export function d4TeamOptions(teams: readonly D4TeamChoice[]): D4Option[] {
  return teams.map((t) => ({
    value: t.id,
    label: t.name,
    icon: (
      <span className="d4-team-tile" aria-hidden>
        <IconUsers />
      </span>
    ),
    trailing: t.members === undefined ? undefined : memberText(t.members),
    disabled: t.disabled,
  }));
}

interface Shared {
  people: readonly D4Person[];
  /** Mostra "Sem responsável" (ou o texto dado) no topo. */
  noneLabel?: string;
  groupByTeam?: boolean;
  /** Padrão: busca quando houver mais de 6 pessoas. */
  searchable?: boolean;
  placeholder?: string;
  title?: string;
  "aria-label"?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  layerClassName?: string;
  loading?: boolean;
  error?: React.ReactNode;
  onRetry?: () => void;
}

export type D4PersonSelectProps = Shared &
  (
    | {
        multiple?: false;
        /** `null` ou vazio com `noneLabel`: "Sem responsável". */
        value?: string | null;
        /** `kind` diz de onde veio; `null` é "Sem responsável". */
        onValueChange?: (value: string | null, kind: "person" | "team") => void;
        /** Com equipes, mostra o seletor Pessoa | Equipe. */
        teams?: readonly D4TeamChoice[];
        mode?: "person" | "team";
        onModeChange?: (mode: "person" | "team") => void;
      }
    | { multiple: true; value: readonly string[]; onValueChange?: (value: string[]) => void }
  );

/** Escolha de pessoa (única ou múltipla) ou de equipe. */
export function D4PersonSelect(props: D4PersonSelectProps) {
  if (props.multiple) return <Multi {...props} />;
  return <Single {...props} />;
}

function Multi({ people, noneLabel, groupByTeam, searchable, multiple: _m, value, onValueChange, ...rest }: Shared & { multiple: true; value: readonly string[]; onValueChange?: (v: string[]) => void }) {
  void _m;
  return (
    <D4MultiSelect
      {...rest}
      options={d4PersonOptions(people, { noneLabel, groupByTeam })}
      searchable={searchable ?? people.length > 6}
      searchPlaceholder="Buscar pessoa…"
      placeholder={rest.placeholder ?? "Escolher pessoas"}
      title={rest.title ?? "Pessoas"}
      value={value}
      onValueChange={onValueChange}
    />
  );
}

function Single({
  people,
  teams,
  noneLabel,
  groupByTeam,
  searchable,
  value,
  onValueChange,
  mode: modeProp,
  onModeChange,
  placeholder = "Escolher pessoa",
  title,
  "aria-label": ariaLabel,
  id,
  disabled,
  className,
  layerClassName,
  loading,
  error,
  onRetry,
}: Shared & {
  value?: string | null;
  onValueChange?: (value: string | null, kind: "person" | "team") => void;
  teams?: readonly D4TeamChoice[];
  mode?: "person" | "team";
  onModeChange?: (mode: "person" | "team") => void;
}) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const [ownMode, setOwnMode] = React.useState<"person" | "team">(() =>
    teams?.some((t) => t.id === value) ? "team" : "person",
  );
  const mode = modeProp ?? ownMode;
  const hasTeams = Boolean(teams?.length);
  const team = mode === "team" && hasTeams;
  const options = team ? d4TeamOptions(teams ?? []) : d4PersonOptions(people, { noneLabel, groupByTeam });
  const current = value ?? (noneLabel ? D4_NO_PERSON : null);
  const person = people.find((p) => p.id === value);
  const chosenTeam = teams?.find((t) => t.id === value);
  const label = title ?? ariaLabel ?? (team ? "Equipe" : "Pessoa");
  const setMode = (m: "person" | "team") => {
    setOwnMode(m);
    onModeChange?.(m);
  };
  return (
    <>
      <D4SelectTrigger
        ref={ref}
        role="combobox"
        id={id}
        aria-label={ariaLabel}
        aria-controls={choice.open ? choice.layer.id : undefined}
        disabled={disabled}
        open={choice.open}
        empty={!person && !chosenTeam && current !== D4_NO_PERSON}
        icon={
          person ? (
            <D4Avatar name={person.name} imageUrl={person.imageUrl} bot={person.bot} size="xs" srLabel={false} />
          ) : chosenTeam ? (
            <span className="d4-team-tile" data-size="xs" aria-hidden>
              <IconUsers />
            </span>
          ) : current === D4_NO_PERSON ? (
            <D4Avatar size="xs" srLabel={false} />
          ) : undefined
        }
        className={className}
        onClick={choice.toggle}
        onArrow={choice.show}
      >
        {person?.name ?? chosenTeam?.name ?? (current === D4_NO_PERSON ? noneLabel : placeholder)}
      </D4SelectTrigger>
      <D4ChoiceLayer {...choice.layer} anchor={ref} label={label} title={title} className={layerClassName}>
        {hasTeams ? (
          <div className="d4-seg d4-choice-seg" role="group" aria-label="Escolher por">
            {(["person", "team"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                className="d4-seg-item"
                onClick={() => setMode(m)}
              >
                {m === "person" ? "Pessoa" : "Equipe"}
              </button>
            ))}
          </div>
        ) : null}
        <D4OptionList
          // Trocar de modo recomeça a busca e a navegação.
          key={mode}
          options={options}
          label={label}
          value={team ? value : current}
          searchable={searchable ?? options.length > 6}
          searchPlaceholder={team ? "Buscar equipe…" : "Buscar pessoa…"}
          loading={loading}
          error={error}
          onRetry={onRetry}
          emptyText={team ? "Nenhuma equipe" : "Nenhuma pessoa"}
          onValueChange={(v) => {
            onValueChange?.(v === D4_NO_PERSON ? null : v, team ? "team" : "person");
            choice.close();
          }}
        />
      </D4ChoiceLayer>
    </>
  );
}
