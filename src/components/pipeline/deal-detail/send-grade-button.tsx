"use client";

import { IconFileText as FileText } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { insertComposerSequence } from "@/lib/composer-insert";

import type { DealProductItem } from "./shared";

/** Coloca a grade curricular do curso no chat, sob demanda (nunca é anexada sozinha). */
export function SendGradeButton({ item }: { item: DealProductItem }) {
  const grade = item.grade ?? null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-6 gap-1 rounded-lg px-1.5 text-[11px] text-ink-muted hover:text-[var(--brand-primary)]"
      aria-label={`Enviar grade de ${item.productName}`}
      title={grade ? "Enviar a grade curricular deste curso" : "Curso sem grade cadastrada"}
      disabled={!grade}
      onClick={() => {
        if (!grade) return;
        insertComposerSequence([
          {
            text: "",
            media: [
              {
                url: grade.url,
                name: grade.fileName,
                mimeType: grade.mimeType,
                sendBeforeText: false,
                kind: "grade",
              },
            ],
          },
        ]);
      }}
    >
      <FileText className="size-3" />
      Enviar grade
    </Button>
  );
}
