"use client";

import { useState } from "react";
import { IconSearch } from "@tabler/icons-react";

import { EMOJI_CATEGORIES } from "@/components/inbox/emoji-picker";

/**
 * Seletor completo de emoji na nova interface ("Mais emojis" do popover do composer).
 * Mesmos emojis e a mesma busca do `EmojiPicker` da clássica; visual com as peças D4
 * (campo `.d4-search`, abas de categoria e a grade de 44px do popover `.emo-grid`).
 */
export function EmojiPickerD4({ onPick }: { onPick: (emoji: string) => void }) {
  const [cat, setCat] = useState(0);
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const named = q ? EMOJI_CATEGORIES.filter((c) => c.name.toLowerCase().includes(q)) : [];
  const list: readonly string[] = q
    ? named.length > 0
      ? named.flatMap((c) => c.emojis)
      : EMOJI_CATEGORIES.flatMap((c) => c.emojis).filter((e, i, arr) => arr.indexOf(e) === i && e.includes(search.trim()))
    : EMOJI_CATEGORIES[cat].emojis;
  return (
    <div className="d4-chat-emo-all">
      <label className="d4-search d4-chat-emo-find">
        <IconSearch aria-hidden />
        <span className="d4-sr">Buscar emoji</span>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar emoji…" autoComplete="off" />
      </label>
      {!q ? (
        <div className="d4-chat-emo-cats" role="group" aria-label="Categorias">
          {EMOJI_CATEGORIES.map((c, i) => (
            <button key={c.name} type="button" className="d4-chat-emo-cat" aria-pressed={cat === i} aria-label={c.name} title={c.name} onClick={() => setCat(i)}>
              {c.emojis[0]}
            </button>
          ))}
        </div>
      ) : null}
      {list.length > 0 ? (
        <div className="d4-chat-emo-grid" data-kind="all">
          {list.map((emoji, i) => (
            <button key={`${emoji}-${i}`} type="button" className="d4-chat-emo" aria-label={`Inserir ${emoji}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(emoji)}>
              {emoji}
            </button>
          ))}
        </div>
      ) : (
        <p className="d4-chat-emo-none" role="status">
          Nenhum emoji encontrado.
        </p>
      )}
    </div>
  );
}
