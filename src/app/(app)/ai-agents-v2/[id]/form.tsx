"use client";

/**
 * Peças de formulário do editor de agente nas duas interfaces. Têm os mesmos
 * nomes e propriedades das peças de `components/ui`: fora de `AgentFormD4`
 * entregam exatamente elas; dentro, o desenho da D4 (protótipo d4-ag.js) e o
 * nome do campo ligado ao controle.
 */
import * as React from "react";
import {
  IconAdjustmentsHorizontal,
  IconArrowForwardUp,
  IconArrowsShuffle,
  IconArrowsSplit,
  IconBan,
  IconBell,
  IconBolt,
  IconBrain,
  IconBrandWhatsapp,
  IconBuilding,
  IconBulb,
  IconCalendarEvent,
  IconCalendarPlus,
  IconCash,
  IconCheck,
  IconChecks,
  IconClipboardList,
  IconClock,
  IconFileInvoice,
  IconFileText,
  IconFolders,
  IconForms,
  IconGitBranch,
  IconHeadset,
  IconHelpCircle,
  IconHierarchy2,
  IconHistory,
  IconHourglass,
  IconId,
  IconKey,
  IconKeyboard,
  IconLink,
  IconListCheck,
  IconListDetails,
  IconLogout,
  IconMessage2,
  IconMessageChatbot,
  IconMessageCircle,
  IconMessages,
  IconMicrophone,
  IconMoodSad,
  IconMoodSmile,
  IconNotes,
  IconPackage,
  IconPaperclip,
  IconPlus,
  IconRepeat,
  IconRocket,
  IconRoute,
  IconSchool,
  IconSend,
  IconSettings,
  IconShieldCheck,
  IconStar,
  IconTag,
  IconTarget,
  IconTemplate,
  IconTrendingDown,
  IconUser,
  IconUserHeart,
  IconUserPlus,
  IconUserQuestion,
  IconUsers,
  IconX,
  type Icon,
} from "@tabler/icons-react";

import { ChipInput as BaseChipInput } from "@/components/ai-agents/chip-input";
import { Button as BaseButton } from "@/components/ui/button";
import { Input as BaseInput, type InputProps } from "@/components/ui/input";
import { Label as BaseLabel } from "@/components/ui/label";
import { SelectContent as BaseSelectContent,
  SelectNative as BaseSelectNative,
  SelectTrigger as BaseSelectTrigger,
  type SelectNativeProps, useSelectContext } from "@/components/ui/select";
import { Switch as BaseSwitch, type SwitchProps } from "@/components/ui/switch";
import { Textarea as BaseTextarea, type TextareaProps } from "@/components/ui/textarea";
import { MultiSelectPopover as BaseMultiSelect } from "@/features/dashboard-v2/components/multi-select-popover";
import { cn } from "@/lib/utils";

import { useCardColumns } from "./card-columns";
import { AgentFormContext, FieldContext, useAgentFormD4, useFieldInfo, type FieldInfo } from "./form-context";

/* ── Área da aba ─────────────────────────────────────────────────────────── */

/** Conteúdo de uma aba na D4: cartões em até duas colunas, ou numa só (`single`). */
export function AgentFormD4({ single, children }: { single?: boolean; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  useCardColumns(ref);
  return (
    <AgentFormContext.Provider value>
      <div ref={ref} className="d4-ag-flow" data-cols={single ? "1" : undefined}>
        {children}
      </div>
    </AgentFormContext.Provider>
  );
}

/** Classe de um agrupador: na D4 ele some e os cartões entram nas colunas. */
export function useStepsClass(classic = "space-y-6"): string {
  return useAgentFormD4() ? "d4-ag-steps" : classic;
}

const CARD_ICONS: Record<string, Icon> = {
  Nome: IconId,
  "Tom de voz": IconMessageCircle,
  "Como terminar as respostas": IconMessage2,
  "Boas-vindas": IconMoodSmile,
  "Primeiro atendimento": IconUserHeart,
  "Confirmar quem é o cliente": IconId,
  "Se o número não estiver no cadastro": IconUserPlus,
  "Se o cliente mandar áudio, imagem ou arquivo": IconPaperclip,
  Despedida: IconLogout,
  "Motivo ao perder o negócio": IconTrendingDown,
  "Cliente sem responder": IconHourglass,
  "Resumir o atendimento": IconNotes,
  Tabulação: IconTag,
  "Usar o texto do disparo": IconSend,
  "Dados a gravar ao encerrar": IconForms,
  "Continuar a automação ao encerrar": IconGitBranch,
  "Depois de encerrar": IconChecks,
  "Retomar mais tarde": IconRepeat,
  "Follow-up por etapa": IconListDetails,
  "Envios automáticos": IconSend,
  "Para quem ele passa a conversa": IconArrowForwardUp,
  "Como a conversa entra no departamento": IconBuilding,
  "Distribuir no modo por leads": IconArrowsShuffle,
  "Palavras que pedem uma pessoa": IconUserQuestion,
  "Previsão de espera": IconClock,
  "Mensagens automáticas": IconMessages,
  "Quando não souber": IconHelpCircle,
  "Se o cliente se irritar": IconMoodSad,
  "Quando ele para de insistir": IconBan,
  "Onde ele atende": IconBrandWhatsapp,
  "Como ele responde": IconMessageChatbot,
  "Horário de atendimento": IconClock,
  Materiais: IconFolders,
  "O que ele acharia": IconBulb,
  "Trechos que ele lê": IconFileText,
  "Datas cadastradas": IconCalendarEvent,
  "Importar calendário": IconCalendarPlus,
  "Avisos temporários": IconBell,
  "Dados do cliente": IconUser,
  "Informações montadas": IconTemplate,
  "Informações da empresa": IconBuilding,
  "Mensagens prontas que ele pode enviar": IconMessage2,
  "Flows que ele pode enviar": IconHierarchy2,
  Catálogo: IconPackage,
  "Aprender com conversas": IconSchool,
  "Rascunho do material": IconFileText,
  "Conversas lidas": IconMessages,
  "Escutar a equipe": IconHeadset,
  Propostas: IconFileInvoice,
  Decididas: IconChecks,
  Assuntos: IconListDetails,
  "Testar reconhecimento": IconTarget,
  "Reconhecimento de assunto": IconAdjustmentsHorizontal,
  "Sempre pode": IconChecks,
  "Ações que você libera": IconBolt,
  "Atalhos automáticos": IconArrowsSplit,
  "Assuntos que ele não trata": IconBan,
  "Modelo de IA": IconBrain,
  "Contas dos modelos": IconKey,
  "Limite de gasto": IconCash,
  "Resposta por áudio": IconMicrophone,
  "Parecer humano no WhatsApp": IconKeyboard,
  "Sites que ele pode mandar como link": IconLink,
  "Resposta sempre no formato do agente": IconShieldCheck,
  Versões: IconHistory,
  "Validação da configuração": IconShieldCheck,
  "Mapa de roteamento": IconRoute,
  "Conversas pelo WhatsApp": IconBrandWhatsapp,
  "Comparar com a equipe": IconUsers,
  "Comparações feitas": IconHistory,
  "Feedback do agente": IconClipboardList,
  Relatórios: IconHistory,
  "Auditoria do motor": IconSettings,
  "Qualidade da resposta": IconStar,
  "Relatório de ações": IconListCheck,
};

/** Cartão da D4 com ícone e título. `wide` ocupa as duas colunas. */
export function CardD4({
  title,
  description,
  wide,
  icon,
  action,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  wide?: boolean;
  /** Título que muda (com data ou número) diz o próprio ícone. */
  icon?: Icon;
  /** Botões à direita do título. */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const Glyph = icon ?? CARD_ICONS[title] ?? (title.startsWith("Publicar a versão") ? IconRocket : IconAdjustmentsHorizontal);
  return (
    <section className="d4-scard d4-ag-c" aria-labelledby={id} data-wide={wide ? "" : undefined}>
      <div className="d4-ag-chead">
        <span className="d4-scard-ic" aria-hidden>
          <Glyph />
        </span>
        <h3 id={id} className="d4-scard-title">
          {title}
        </h3>
        {action ? <div className="d4-ag-acts">{action}</div> : null}
      </div>
      {description ? <p className="d4-ag-desc">{description}</p> : null}
      {children}
    </section>
  );
}

/* ── Campo ───────────────────────────────────────────────────────────────── */

/**
 * Campo da D4: rótulo, controle e dica. O primeiro controle de texto recebe o
 * rótulo de verdade (clicar nele põe o cursor no campo).
 */
export function FieldD4({
  label,
  hint,
  hintFirst,
  controlId: givenId,
  className,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  /** A dica fica antes do controle (listas, etiquetas e escolhas). */
  hintFirst?: boolean;
  /** Quando o controle já tem id próprio. */
  controlId?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const [named, setNamed] = React.useState(false);
  const controlId = givenId ?? `${id}-c`;
  const info = React.useMemo<FieldInfo>(
    () => ({ label, labelId: `${id}-l`, controlId, hintId: hint ? `${id}-h` : undefined }),
    [id, controlId, label, hint],
  );
  // Nem todo campo tem um controle de texto (há escolhas e listas): só então o rótulo aponta para ele.
  React.useLayoutEffect(() => {
    setNamed(!!box.current?.querySelector(`[id="${controlId}"]`));
  }, [controlId, children]);
  const help = hint ? (
    <p id={`${id}-h`} className="d4-ag-hint">
      {hint}
    </p>
  ) : null;
  const Tag = named ? "label" : "span";
  return (
    <FieldContext.Provider value={info}>
      <div ref={box} className={cn("d4-ag-field", className)}>
        <Tag id={`${id}-l`} className="d4-ag-label" {...(named ? { htmlFor: controlId } : {})}>
          {label}
        </Tag>
        {hintFirst ? help : null}
        {children}
        {hintFirst ? null : help}
      </div>
    </FieldContext.Provider>
  );
}

/** Nome e dica do campo em volta, para um controle que não tem nome próprio. */
function useNamed(props: { id?: string; "aria-label"?: string; "aria-describedby"?: string }) {
  const d4 = useAgentFormD4();
  const field = useFieldInfo();
  if (!d4 || !field || (props.id && props.id !== field.controlId) || props["aria-label"]) return {};
  return { id: field.controlId, "aria-describedby": props["aria-describedby"] ?? field.hintId };
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>((props, ref) => (
  <BaseInput ref={ref} {...props} {...useNamed(props)} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>((props, ref) => (
  <BaseTextarea ref={ref} {...props} {...useNamed(props)} />
));
Textarea.displayName = "Textarea";

export const SelectNative = React.forwardRef<HTMLSelectElement, SelectNativeProps>((props, ref) => (
  <BaseSelectNative ref={ref} {...props} {...useNamed(props)} />
));
SelectNative.displayName = "SelectNative";

/** O botão da lista diz o nome do campo e a opção escolhida. */
export function SelectTrigger(props: React.ComponentProps<typeof BaseSelectTrigger>) {
  const d4 = useAgentFormD4();
  const field = useFieldInfo();
  const own = React.useId();
  if (!d4) return <BaseSelectTrigger {...props} />;
  const named = field && !props["aria-label"] ? { id: own, "aria-labelledby": `${field.labelId} ${own}` } : {};
  return <BaseSelectTrigger aria-haspopup="true" {...props} {...named} className={cn("d4-ag-trigger", props.className)} />;
}

/**
 * A lista abre no fim da página: sem isto o teclado não chega nela. O foco vai
 * para a opção escolhida, as setas andam, Esc fecha e devolve o foco ao campo.
 */
function ListKeyboardD4() {
  const { setOpen, triggerRef } = useSelectContext("SelectContent");
  const mark = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    mark.current?.parentElement?.querySelectorAll('[data-slot="select-item"]').forEach((el) => {
      el.setAttribute("role", "menuitemradio");
      el.setAttribute("aria-checked", String(el.hasAttribute("data-selected")));
    });
  });
  React.useEffect(() => {
    const list = mark.current?.parentElement;
    const trigger = triggerRef.current?.querySelector<HTMLElement>('[data-slot="select-trigger"]');
    if (!list) return;
    const items = () => [...list.querySelectorAll<HTMLElement>('[data-slot="select-item"]:not(:disabled)')];
    (list.querySelector<HTMLElement>("[data-selected]") ?? items()[0])?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const all = items();
      const at = all.indexOf(document.activeElement as HTMLElement);
      const to = { ArrowDown: at + 1, ArrowUp: at - 1 + all.length, Home: 0, End: all.length - 1 }[e.key];
      if (to !== undefined) {
        e.preventDefault();
        all[to % all.length]?.focus();
      } else if (e.key === "Escape" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    list.addEventListener("keydown", onKey);
    return () => {
      list.removeEventListener("keydown", onKey);
      // Clique fora leva o foco para onde a pessoa clicou.
      if (document.activeElement === document.body || list.contains(document.activeElement)) trigger?.focus({ preventScroll: true });
    };
  }, [setOpen, triggerRef]);
  return <span ref={mark} hidden />;
}

export function SelectContent(props: React.ComponentProps<typeof BaseSelectContent>) {
  const d4 = useAgentFormD4();
  if (!d4) return <BaseSelectContent {...props} />;
  return (
    <BaseSelectContent role="menu" {...props} className={cn("d4-ag-pop", props.className)}>
      <ListKeyboardD4 />
      {props.children}
    </BaseSelectContent>
  );
}

export function Label(props: React.ComponentProps<typeof BaseLabel>) {
  const d4 = useAgentFormD4();
  if (!d4) return <BaseLabel {...props} />;
  return <BaseLabel {...props} className="d4-ag-label" />;
}

export function Switch(props: SwitchProps) {
  const d4 = useAgentFormD4();
  if (!d4) return <BaseSwitch {...props} />;
  const { checked, onCheckedChange, disabled, id } = props;
  return (
    <button
      type="button"
      role="switch"
      id={id}
      className="d4-sw"
      data-size="lg"
      aria-checked={checked}
      aria-label={props["aria-label"]}
      aria-labelledby={props["aria-labelledby"]}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
    />
  );
}

type ButtonProps = React.ComponentProps<typeof BaseButton>;

export function Button(props: ButtonProps) {
  const d4 = useAgentFormD4();
  if (!d4) return <BaseButton {...props} />;
  const { variant: _variant, size, className: _className, asChild: _asChild, children, ...rest } = props as ButtonProps & { asChild?: boolean };
  void _variant;
  void _className;
  void _asChild;
  return (
    <button type="button" {...rest} className="d4-btn d4-ag-add" data-variant={size === "icon" ? "icon" : undefined}>
      {children}
    </button>
  );
}

export function ChipInput(props: React.ComponentProps<typeof BaseChipInput>) {
  const d4 = useAgentFormD4();
  const field = useFieldInfo();
  if (!d4) return <BaseChipInput {...props} />;
  return <BaseChipInput {...props} variant="d4" inputId={field?.controlId} inputLabel={field ? undefined : props.inputLabel} />;
}

/* ── Escolhas ────────────────────────────────────────────────────────────── */

/** Até aqui as opções aparecem todas na tela, como etiquetas; acima, numa lista com busca. */
export const CHIPS_MAX = 12;

type MultiSelectProps = React.ComponentProps<typeof BaseMultiSelect>;

export function MultiSelectPopover(props: MultiSelectProps) {
  const d4 = useAgentFormD4();
  const field = useFieldInfo();
  if (!d4) return <BaseMultiSelect {...props} />;
  const { options, selected = [], onChange = () => {}, label, emptyLabel } = props;
  if (options.length > CHIPS_MAX) {
    return (
      <div className="d4-ag-multi">
        <BaseMultiSelect {...props} triggerClassName="d4-ag-trigger" />
      </div>
    );
  }
  if (options.length === 0) return <p className="d4-ag-hint">{emptyLabel ?? "Nada cadastrado no CRM."}</p>;
  return (
    <div className="d4-ag-chips" role="group" aria-label={field?.label ?? label}>
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            className="d4-tchip"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((v) => v !== o.value) : [...selected, o.value])}
          >
            {on ? <IconCheck aria-hidden /> : null}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Escolha única com explicação em cada opção. */
export function RadioCardsD4<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; hint?: string }>;
  onChange: (v: T) => void;
}) {
  const name = React.useId();
  return (
    <div className="d4-ag-radios" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} className="d4-ag-radio">
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span>
            <span className="d4-ag-label">{o.label}</span>
            {o.hint ? <span className="d4-ag-hint">{o.hint}</span> : null}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Texto curto em lista (botões de resposta): uma linha por item. */
export function ShortListD4({
  values,
  onChange,
  itemLabel,
  addLabel,
  placeholder,
  max,
  maxLength,
}: {
  values: string[];
  onChange: (v: string[]) => void;
  itemLabel: string;
  addLabel: string;
  placeholder?: string;
  max: number;
  maxLength?: number;
}) {
  const list = values.slice(0, max);
  const box = React.useRef<HTMLDivElement>(null);
  const added = React.useRef(false);
  React.useEffect(() => {
    if (!added.current) return;
    added.current = false;
    const inputs = box.current?.querySelectorAll<HTMLInputElement>("input");
    inputs?.[inputs.length - 1]?.focus();
  }, [list.length]);
  return (
    <div ref={box} className="d4-ag-list">
      {list.length > 0 ? (
        <ul className="d4-ag-li">
          {list.map((v, i) => (
            <li key={i} className="d4-ag-li-i">
              <input
                className="d4-ag-li-t"
                value={v}
                maxLength={maxLength}
                placeholder={placeholder}
                aria-label={`${itemLabel} ${i + 1}`}
                onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                aria-label={`Remover ${itemLabel.toLowerCase()} ${i + 1}`}
                onClick={() => onChange(list.filter((_, j) => j !== i))}
              >
                <IconX aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {list.length < max ? (
        <button
          type="button"
          className="d4-btn d4-ag-add"
          onClick={() => {
            added.current = true;
            onChange([...list, ""]);
          }}
        >
          <IconPlus aria-hidden />
          <span>{addLabel}</span>
        </button>
      ) : null}
    </div>
  );
}
