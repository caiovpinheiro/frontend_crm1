import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import { IconMoodSmile } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { ButtonGlass } from "@/components/crm/button-glass";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { EmojiPicker } from "@/components/inbox/emoji-picker";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import { EmojiPickerD4 } from "@/features/team-chat/emoji-picker-d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/** Estado do painel de emoji: fecha no clique-fora e no ESC. */
export function useEmojiPanel() {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const emojiWrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!emojiOpen) return;
    function onDoc(e: MouseEvent) {
      // D4: o painel abre numa camada fora do composer; clicar nele não é "fora".
      if (e.target instanceof Element && e.target.closest("[data-emoji-layer]")) return;
      if (emojiWrapRef.current && !emojiWrapRef.current.contains(e.target as Node)) {
        setEmojiOpen(false);
      }
    }
    function onEsc(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") setEmojiOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
    };
  }, [emojiOpen]);

  return { emojiOpen, setEmojiOpen, emojiWrapRef };
}

/** Botão smiley + painel de emoji (abre acima do botão). */
export function EmojiButton({
  emojiWrapRef,
  emojiOpen,
  setEmojiOpen,
  inputDisabled,
  busy,
  insertEmoji,
}: {
  emojiWrapRef: RefObject<HTMLDivElement | null>;
  emojiOpen: boolean;
  setEmojiOpen: Dispatch<SetStateAction<boolean>>;
  inputDisabled: boolean;
  busy: boolean;
  insertEmoji: (emoji: string) => void;
}) {
  const d4 = useUiD4Active();
  function pick(emoji: string) {
    insertEmoji(emoji);
    setEmojiOpen(false);
  }
  return (
    <div ref={emojiWrapRef} className="relative">
      <TooltipGlass label="Emoji" side="top">
        <span className="inline-flex">
          <ButtonGlass
            type="button"
            variant="icon"
            size="icon"
            aria-label="Emoji"
            aria-expanded={emojiOpen}
            className={cn(
              "h-9 w-9 shrink-0",
              emojiOpen && "text-[var(--brand-primary)]",
            )}
            onClick={(e) => {
              e.stopPropagation();
              setEmojiOpen((v) => !v);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            disabled={inputDisabled || busy}
          >
            <IconMoodSmile size={20} />
          </ButtonGlass>
        </span>
      </TooltipGlass>
      {d4 ? (
        // Mesmo painel de emojis do Bwipo Chat: segue o tema e não sai da tela no celular.
        <D4Layer
          open={emojiOpen}
          anchor={emojiWrapRef}
          side="top"
          align="start"
          sheet={false}
          restoreFocus={false}
          onClose={(reason) => {
            setEmojiOpen(false);
            if (reason === "esc") emojiWrapRef.current?.querySelector("button")?.focus();
          }}
          className="d4-chat-emo-pop"
          role="dialog"
          aria-label="Emojis"
          data-emoji-layer=""
        >
          <EmojiPickerD4 onPick={pick} />
        </D4Layer>
      ) : null}
      {!d4 && emojiOpen && (
        <div
          className="absolute bottom-12 left-0 z-50 w-[380px]"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <EmojiPicker
            open={emojiOpen}
            onPick={pick}
          />
        </div>
      )}
    </div>
  );
}
