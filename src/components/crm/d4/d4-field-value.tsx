"use client";

/**
 * Valor de um campo personalizado na nova interface (D4), como no protótipo (`d4-f1.js`, `fmt`):
 * Sim/Não com ícone, data por extenso, opções em pílulas e link clicável. Só desenho: o valor
 * chega como a API devolve (texto) e nada é gravado aqui. CSS: `d4-ficha.css` (`.d4-fv-*`).
 */
import * as React from "react";
import {
  IconAlertCircle,
  IconAt,
  IconCalendar,
  IconCircleCheck,
  IconCircleX,
  IconCurrencyReal,
  IconExternalLink,
  IconForms,
  IconHash,
  IconLink,
  IconList,
  IconListCheck,
  IconPhone,
  IconSquareCheck,
} from "@tabler/icons-react";

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "true"/"Sim"/"1" → true; "false"/"Não"/"0" → false; o resto → null (mostra o texto como veio). */
export function d4ParseBool(raw: string | null | undefined): boolean | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "true" || v === "1" || v === "yes" || v === "sim") return true;
  if (v === "false" || v === "0" || v === "no" || v === "não" || v === "nao") return false;
  return null;
}

/** "2027-01-18" ou "18/01/2027" → "18 de janeiro de 2027". Outro formato volta como veio. */
export function d4DateLong(raw: string): string {
  const v = raw.trim();
  let d: number, m: number, y: string;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  if (iso) {
    y = iso[1];
    m = +iso[2];
    d = +iso[3];
  } else if (br) {
    y = br[3];
    m = +br[2];
    d = +br[1];
  } else return raw;
  if (m < 1 || m > 12 || d < 1 || d > 31) return raw;
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

/** Opções de multi-seleção: lista em JSON ou texto separado por vírgula. */
export function d4MultiOptions(raw: string): string[] {
  const v = raw.trim();
  if (v.startsWith("[")) {
    try {
      const parsed = JSON.parse(v) as unknown;
      if (Array.isArray(parsed)) return parsed.map((o) => String(o).trim()).filter(Boolean);
    } catch {
      /* texto solto: separa por vírgula */
    }
  }
  return v.split(",").map((o) => o.trim()).filter(Boolean);
}

/** Só http(s) vira link; sem protocolo, vale https. Outro esquema (javascript:, data:…) fica texto. */
export function d4SafeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v || /\s/.test(v)) return null;
  const withProto = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Ícone do tipo antes do rótulo (protótipo `d4-f1.js`, página do negócio: lista, calendário, #, link,
 *  caixa de seleção, opções, R$). Moeda só quando a API mandar o tipo; o resto cai no ícone de texto. */
export function d4FieldTypeIcon(type?: string | null): React.ReactNode {
  switch ((type ?? "TEXT").toUpperCase()) {
    case "SELECT":
      return <IconList aria-hidden />;
    case "MULTI_SELECT":
      return <IconListCheck aria-hidden />;
    case "DATE":
    case "DATETIME":
      return <IconCalendar aria-hidden />;
    case "NUMBER":
    case "DECIMAL":
      return <IconHash aria-hidden />;
    case "URL":
      return <IconLink aria-hidden />;
    case "BOOLEAN":
      return <IconSquareCheck aria-hidden />;
    case "CURRENCY":
    case "MONEY":
      return <IconCurrencyReal aria-hidden />;
    case "EMAIL":
      return <IconAt aria-hidden />;
    case "PHONE":
      return <IconPhone aria-hidden />;
    default:
      return <IconForms aria-hidden />;
  }
}

/**
 * Número no formato brasileiro ("2400" → "2.400"), sem perder casas decimais. Fica como veio o que
 * não é quantidade: zero à esquerda (código) e 11 dígitos ou mais (CPF, CNPJ, telefone).
 */
function d4NumberText(raw: string): string {
  const m = /^-?(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!m || (m[1].length > 1 && m[1].startsWith("0")) || m[1].length >= 11) return raw;
  const decimals = Math.min(m[2]?.length ?? 0, 20);
  return Number(raw).toLocaleString("pt-BR", { maximumFractionDigits: decimals });
}

/** O valor pronto para a tela, por tipo. Vazio: `null` (quem usa mostra "Sem valor"). */
export function D4FieldValue({ type, value }: { type?: string | null; value: string | null | undefined }) {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const t = (type ?? "TEXT").toUpperCase();
  if (t === "BOOLEAN") {
    const on = d4ParseBool(raw);
    if (on === null) return <>{raw}</>;
    return (
      <span className="d4-fv-bool" data-on={on ? "true" : "false"}>
        {on ? <IconCircleCheck aria-hidden /> : <IconCircleX aria-hidden />}
        <span>{on ? "Sim" : "Não"}</span>
      </span>
    );
  }
  if (t === "DATE") return <>{d4DateLong(raw)}</>;
  if (t === "NUMBER" || t === "DECIMAL") return <>{d4NumberText(raw)}</>;
  if (t === "MULTI_SELECT") {
    const opts = d4MultiOptions(raw);
    if (opts.length === 0) return null;
    return (
      <span className="d4-fv-opts">
        {opts.map((o, i) => (
          <span key={`${o}-${i}`} className="d4-fv-opt">
            {o}
          </span>
        ))}
      </span>
    );
  }
  if (t === "URL") {
    const href = d4SafeUrl(raw);
    if (!href) return <>{raw}</>;
    const text = raw.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    return (
      <a className="d4-fv-link" href={href} target="_blank" rel="noopener noreferrer" title={raw}>
        <IconExternalLink aria-hidden />
        <span>{text}</span>
        <span className="d4-sr"> (abre em nova aba)</span>
      </a>
    );
  }
  return <>{raw}</>;
}

/**
 * Valor em uma linha de texto, para o chip do card do Kanban (protótipo `d4-f1.js`, `plain`):
 * Sim/Não, data por extenso, opções separadas por vírgula, número no formato brasileiro e link sem o protocolo.
 * Vazio: `null` (o chip não aparece).
 */
export function d4FieldPlainText(type: string | null | undefined, value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const t = (type ?? "TEXT").toUpperCase();
  if (t === "BOOLEAN") {
    const on = d4ParseBool(raw);
    return on === null ? raw : on ? "Sim" : "Não";
  }
  if (t === "DATE") return d4DateLong(raw);
  if (t === "MULTI_SELECT") return d4MultiOptions(raw).join(", ") || null;
  if (t === "NUMBER" || t === "DECIMAL") return d4NumberText(raw);
  if (t === "URL") return raw.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return raw;
}

/** Texto do botão Copiar da linha (protótipo `D4C.btn`): Sim/Não não copia (`null`), link copia o endereço inteiro, o resto o texto da tela. */
export function d4FieldCopyText(type: string | null | undefined, value: string | null | undefined): string | null {
  const t = (type ?? "TEXT").toUpperCase();
  if (t === "BOOLEAN") return null;
  if (t === "URL") return (value ?? "").trim() || null;
  return d4FieldPlainText(type, value);
}

/** Selo "Obrigatório" do campo obrigatório sem valor (protótipo `.badge[data-tone=warning]`). */
export function D4FieldMissing() {
  return (
    <span className="d4-fv-missing">
      <IconAlertCircle aria-hidden />
      <span>Obrigatório</span>
    </span>
  );
}
