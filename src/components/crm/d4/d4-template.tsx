"use client";

/**
 * Template de mensagem na nova interface (D4): as peças únicas de variável, texto, balão de prévia
 * e linha de variável. Só apresentação: não busca, não valida e não grava nada.
 * A lista e a janela de escolha ficam em `d4-template-list.tsx`. CSS em `d4-template.css`.
 *
 * Protótipo: d4-c2.js `tpBubble`/`tpDetail` (.bub-tpl, .c2-stage) e d4-s2.css (.s2-var, .s2-var-row).
 */
import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import {
  IconArrowForwardUp,
  IconCopy,
  IconExternalLink,
  IconFileText,
  IconForms,
  IconPhone,
  IconPhoto,
  IconTemplate,
  IconVideo,
  type Icon,
} from "@tabler/icons-react";

import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { INTERNAL_TEMPLATE_VARIABLE_OPTIONS } from "@/lib/internal-template-variables";

const TOKEN = /\{\{[^{}]*\}\}/g;
const keyOf = (token: string) => token.slice(2, -2).trim();

/** Etiqueta de variável: azul na lista e no formulário; translúcida dentro do balão azul. */
export function D4Var({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span className="d4-var" title={title}>
      {children}
    </span>
  );
}

/** Nome que a API guarda para a variável `{{n}}`; sem nome cadastrado, `null` (a tela mostra o código). */
export function operatorVariableName(
  list: readonly { key: string; component?: string; label?: string }[] | null | undefined,
  component: "header" | "body",
  key: string,
): string | null {
  const name = list
    ?.find((v) => (v.component === "header" ? "header" : "body") === component && String(v.key ?? "").trim() === key)
    ?.label?.trim();
  return name && name !== key ? name : null;
}

const INTERNAL_NAMES = new Map(INTERNAL_TEMPLATE_VARIABLE_OPTIONS.map((o) => [keyOf(o.token), o.label]));
/** Nome das variáveis dos modelos internos (`{{contato.nome}}`), do catálogo do CRM; fora dele, `null`. */
export const internalVariableName = (key: string): string | null => INTERNAL_NAMES.get(key) ?? null;

/** Troca as marcas de lugar (`\uE000`…) pelas etiquetas, também dentro de *negrito* e _itálico_. */
function fill(node: ReactNode, slots: ReactNode[]): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === "string") {
      if (!/[\uE000-\uF8FF]/.test(child)) return child;
      return child.split(/([\uE000-\uF8FF])/g).map((part, i) => {
        const slot = part.length === 1 ? slots[part.charCodeAt(0) - 0xe000] : undefined;
        return slot === undefined ? part : <Fragment key={i}>{slot}</Fragment>;
      });
    }
    if (isValidElement(child)) {
      const el = child as ReactElement<{ children?: ReactNode }>;
      return cloneElement(el, undefined, fill(el.props.children, slots));
    }
    return child;
  });
}

/**
 * Texto de template com as variáveis `{{…}}` em etiqueta: com o nome quando `nameOf` conhece, senão o
 * código. `valueFor` devolve o valor já preenchido no lugar da etiqueta: texto entra em negrito.
 * `format`: aplica a formatação do WhatsApp (balão de prévia).
 */
export function D4VarText({
  text,
  nameOf,
  valueFor,
  format = false,
}: {
  text: string;
  nameOf?: (key: string) => string | null | undefined;
  valueFor?: (key: string) => ReactNode;
  format?: boolean;
}) {
  const slots: ReactNode[] = [];
  const marked = text.replace(TOKEN, (token) => {
    const key = keyOf(token);
    const value = valueFor?.(key);
    const name = nameOf?.(key);
    slots.push(
      typeof value === "string" && value ? <strong>{value}</strong> : value || <D4Var title={name ? token : undefined}>{name || token}</D4Var>,
    );
    return String.fromCharCode(0xe000 + slots.length - 1);
  });
  return <>{fill(format ? formatWhatsapp(marked) : marked, slots)}</>;
}

export type D4TemplateButton = {
  text: string;
  /** Tipo da Meta (`URL`, `PHONE_NUMBER`…): escolhe o ícone. Sem tipo, sai sem ícone. */
  type?: string | null;
  /** Endereço final, quando a tela mostra. */
  url?: string | null;
};
const BTN_ICON: Record<string, Icon> = {
  QUICK_REPLY: IconArrowForwardUp,
  URL: IconExternalLink,
  PHONE_NUMBER: IconPhone,
  VOICE_CALL: IconPhone,
  FLOW: IconForms,
  OTP: IconCopy,
  COPY_CODE: IconCopy,
};
const MEDIA: Record<string, { icon: Icon; label: string }> = {
  IMAGE: { icon: IconPhoto, label: "Imagem" },
  VIDEO: { icon: IconVideo, label: "Vídeo" },
  DOCUMENT: { icon: IconFileText, label: "Documento" },
};

/**
 * Balão de prévia: a mensagem como sai para o contato, sobre o fundo da conversa.
 * Sem hora inventada nem confirmação de leitura: `time` só quando a tela tem uma hora real.
 */
export function D4TemplatePreview({
  name,
  media,
  image,
  header,
  body,
  placeholder,
  footer,
  buttons,
  time,
  label,
  compact,
  children,
  "data-testid": testId,
}: {
  /** Nome do template: vira a linha "Template · nome". Mensagem comum não passa. */
  name?: string | null;
  /** Formato do cabeçalho de mídia (IMAGE, VIDEO, DOCUMENT). */
  media?: string | null;
  /** Imagem de verdade, quando existe. */
  image?: { url: string; alt: string } | null;
  header?: ReactNode;
  body?: ReactNode;
  /** Texto apagado quando ainda não há mensagem. */
  placeholder?: string;
  footer?: string | null;
  buttons?: D4TemplateButton[] | null;
  time?: string;
  /** Nome acessível, quando quem usa não tem uma região própria. */
  label?: string;
  /** Sem o fundo da conversa (dentro de um bloco que já tem fundo) e com letra menor. */
  compact?: boolean;
  /** Balões seguintes (`D4PreviewBubble`), na ordem de envio. */
  children?: ReactNode;
  "data-testid"?: string;
}) {
  const m = MEDIA[(media ?? "").toUpperCase()];
  const shown = (buttons ?? []).filter((b) => b.text.trim());
  return (
    <div className="d4-tpl-stage" data-compact={compact || undefined} role={label ? "group" : undefined} aria-label={label} data-testid={testId}>
      <D4PreviewBubble>
        {name ? (
          <p className="d4-tpl-name">
            <IconTemplate aria-hidden />
            <span>Template · {name}</span>
          </p>
        ) : null}
        {image?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="d4-tpl-img" src={image.url} alt={image.alt} />
        ) : m ? (
          <p className="d4-tpl-media">
            <m.icon aria-hidden />
            {m.label}
          </p>
        ) : null}
        {header ? (
          <p className="d4-tpl-text" data-part="header">
            {header}
          </p>
        ) : null}
        {body ? <p className="d4-tpl-text">{body}</p> : placeholder ? <p className="d4-tpl-ph">{placeholder}</p> : null}
        {footer?.trim() ? <p className="d4-tpl-foot">{footer}</p> : null}
        {time ? <p className="d4-tpl-time">{time}</p> : null}
        {shown.length > 0 ? (
          <div className="d4-bub-btns">
            {shown.map((b, i) => {
              const BtnIcon = b.type ? (BTN_ICON[b.type.toUpperCase()] ?? IconArrowForwardUp) : null;
              return (
                <div key={i} className="d4-bub-btn">
                  {BtnIcon ? <BtnIcon aria-hidden /> : null}
                  <span>
                    {b.text}
                    {b.url ? <small className="d4-tpl-url">{b.url}</small> : null}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}
      </D4PreviewBubble>
      {children}
    </div>
  );
}

export function D4PreviewBubble({ children }: { children: ReactNode }) {
  return (
    <div className="d4-bub d4-tpl-bub" data-dir="out">
      {children}
    </div>
  );
}

/**
 * Linha de variável: etiqueta `{{n}}` com o nome embaixo, à esquerda, e o campo (ou os dois campos,
 * com `cols={2}`) à direita. O campo é de quem usa: a linha não sabe o que ele grava.
 */
export function D4VarRow({
  code,
  name,
  htmlFor,
  hint,
  cols = 1,
  children,
}: {
  /** `{{1}}`, `{{nome_curso}}`. */
  code: string;
  name?: ReactNode;
  /** Id do campo: a etiqueta vira o rótulo dele. Sem isso, o campo leva `aria-label`. */
  htmlFor?: string;
  hint?: ReactNode;
  cols?: 1 | 2;
  children: ReactNode;
}) {
  const tag = (
    <>
      <D4Var>{code}</D4Var>
      {name ? <span className="d4-tpl-varname">{name}</span> : null}
    </>
  );
  return (
    <div className="d4-tpl-varrow" data-cols={cols}>
      {htmlFor ? (
        <label className="d4-tpl-vartag" htmlFor={htmlFor}>
          {tag}
        </label>
      ) : (
        <span className="d4-tpl-vartag">{tag}</span>
      )}
      {children}
      {hint ? <p className="d4-fld-hint d4-tpl-varhint">{hint}</p> : null}
    </div>
  );
}
