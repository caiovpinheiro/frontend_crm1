"use client";

/**
 * Linha de campo personalizado da aside — extraída para reuso pelas duas
 * seções (`DealCustomFieldsSection` e `CustomFieldsSection`) e pelo view
 * agrupado (`CustomFieldsGroupedView`). Mantém 1:1 o markup do "default
 * variant" original das seções: label à esquerda (40%), valor/input à
 * direita. Sem estilos novos.
 */

import * as React from "react";

import { DelayedHoverLegend } from "@/components/crm/delayed-hover-legend";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { resolveChatMediaUrl } from "@/lib/chat-media-url";

export type FieldWithValue = {
  fieldId: string;
  name: string;
  label: string;
  type: string;
  options: string[];
  required: boolean;
  value: string | null;
};

function storedFileUrl(value: string): boolean {
  const v = value.trim();
  return v.includes("/api/storage/") || v.startsWith("/uploads/");
}

export type StoredFieldFile = {
  href: string;
  kind: "image" | "file";
  name: string;
};

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function singleStoredFile(text: string, name?: string | null, mimeType?: string | null): StoredFieldFile | null {
  if (!text || !storedFileUrl(text)) return null;
  const href = resolveChatMediaUrl(text);
  if (!href) return null;
  const path = (text.split("?")[0] ?? text).trim();
  const isImage = (mimeType ?? "").toLowerCase().startsWith("image/") || /\.(jpe?g|png|gif|webp)$/i.test(path);
  const rawName = text.split("/").pop()?.split("?")[0] ?? "Arquivo";
  return {
    href,
    kind: isImage ? "image" : "file",
    name: name?.trim() || safeDecode(rawName) || "Arquivo",
  };
}

/**
 * Arquivos gravados no campo. Aceita a URL de um arquivo do storage ou o JSON
 * do tipo Documento (`[{ url, name, mimeType }]`, ex.: anexo de WhatsApp Flow).
 */
export function resolveStoredFieldFiles(value: string | null | undefined): StoredFieldFile[] {
  const text = value?.trim() ?? "";
  if (!text) return [];
  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const out: StoredFieldFile[] = [];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const o = item as { url?: unknown; name?: unknown; mimeType?: unknown };
        if (typeof o.url !== "string") continue;
        const f = singleStoredFile(
          o.url.trim(),
          typeof o.name === "string" ? o.name : null,
          typeof o.mimeType === "string" ? o.mimeType : null,
        );
        if (f) out.push(f);
      }
      return out;
    } catch {
      return [];
    }
  }
  const one = singleStoredFile(text);
  return one ? [one] : [];
}

export function resolveStoredFieldFile(value: string | null | undefined): StoredFieldFile | null {
  return resolveStoredFieldFiles(value)[0] ?? null;
}

/** Valor gravado no campo. Arquivo(s) do storage viram a imagem ou o link do anexo. */
export function CustomFieldValueView({
  value,
  align = "left",
}: {
  value: string | null;
  align?: "left" | "right";
}) {
  const text = value?.trim() ?? "";
  if (!text) {
    return <span className="font-normal text-[var(--color-ink-muted)]">—</span>;
  }
  const files = resolveStoredFieldFiles(text);
  if (files.length > 0) {
    return (
      <div className={`flex min-w-0 flex-wrap items-center gap-1.5 ${align === "right" ? "ml-auto justify-end" : ""}`}>
        {files.map((file, i) =>
          file.kind === "image" ? (
            <a
              key={`${file.href}-${i}`}
              href={file.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0"
              aria-label={`Abrir imagem ${file.name}`}
              title={file.name}
            >
              <img src={file.href} alt="" className="h-10 w-10 rounded-[var(--radius-sm)] object-cover" />
            </a>
          ) : (
            <a
              key={`${file.href}-${i}`}
              href={file.href}
              target="_blank"
              rel="noreferrer"
              title={file.name}
              className="block min-w-0 max-w-full truncate text-sm font-medium text-[var(--text-primary)] underline"
            >
              {file.name}
            </a>
          ),
        )}
      </div>
    );
  }
  return (
    <DelayedHoverLegend text={text} className={`min-w-0 ${align === "right" ? "max-w-[65%]" : "flex-1"}`}>
      <span
        data-legend-measure
        className={`block min-w-0 truncate text-sm font-medium text-[var(--text-primary)] ${align === "right" ? "text-right" : ""}`}
      >
        {text}
      </span>
    </DelayedHoverLegend>
  );
}

export function CustomFieldRow({
  field: f,
  editing,
  draft,
  onChange,
  isLast,
}: {
  field: FieldWithValue;
  editing: boolean;
  draft: Record<string, string>;
  onChange: (fieldId: string, value: string) => void;
  isLast: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 px-3.5 py-2.5 ${isLast ? "" : "border-b border-border/80"}`}
    >
      <Label className="w-[40%] shrink-0 text-xs font-medium text-[var(--text-muted)]">
        {f.label}
      </Label>
      {editing && f.type === "DOCUMENT" ? (
        <div className="min-w-0 flex-1">
          <CustomFieldValueView value={f.value} />
        </div>
      ) : editing ? (
        <div className="min-w-0 flex-1">
          {f.type === "SELECT" && f.options.length > 0 ? (
            <SelectNative
              value={draft[f.fieldId] ?? ""}
              onChange={(e) => onChange(f.fieldId, e.target.value)}
              className="h-8 w-full rounded-lg border-border bg-white text-sm"
            >
              <option value="">—</option>
              {f.options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </SelectNative>
          ) : f.type === "BOOLEAN" ? (
            <SelectNative
              value={draft[f.fieldId] ?? ""}
              onChange={(e) => onChange(f.fieldId, e.target.value)}
              className="h-8 w-full rounded-lg border-border bg-white text-sm"
            >
              <option value="">—</option>
              <option value="true">Sim</option>
              <option value="false">Não</option>
            </SelectNative>
          ) : f.type === "DATE" ? (
            <DatePicker
              value={draft[f.fieldId] ?? ""}
              onChange={(value) => onChange(f.fieldId, value)}
            />
          ) : (
            <Input
              type={
                f.type === "NUMBER"
                  ? "number"
                  : f.type === "EMAIL"
                    ? "email"
                    : f.type === "URL"
                      ? "url"
                      : "text"
              }
              value={draft[f.fieldId] ?? ""}
              onChange={(e) => onChange(f.fieldId, e.target.value)}
              className="h-8 w-full rounded-lg border-border bg-white text-sm"
            />
          )}
        </div>
      ) : resolveStoredFieldFile(f.value) ? (
        <div className="min-w-0 flex-1">
          <CustomFieldValueView value={f.value} />
        </div>
      ) : f.value ? (
        <DelayedHoverLegend text={f.value} className="min-w-0 flex-1">
          <span
            data-legend-measure
            className="block min-w-0 truncate text-sm font-medium text-[var(--text-primary)]"
          >
            {f.value}
          </span>
        </DelayedHoverLegend>
      ) : (
        <span className="min-w-0 flex-1 text-sm font-normal text-[var(--color-ink-muted)]">
          —
        </span>
      )}
    </div>
  );
}
