"use client";

import {
  IconCheck,
  IconEye,
  IconMoon,
  IconPalette,
  IconSun,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4SettingsCard } from "@/components/crm/d4";
import { useThemeV2 } from "@/hooks/use-theme-v2";

function Choice({
  name,
  icon: Icon,
  title,
  text,
  checked,
  onPick,
}: {
  name: string;
  icon: TablerIcon;
  title: string;
  text: string;
  checked: boolean;
  onPick: () => void;
}) {
  return (
    <label className="d4-ap-choice">
      <input type="radio" className="d4-ap-in" name={name} checked={checked} onChange={onPick} />
      <span className="d4-ap-ic" aria-hidden>
        <Icon />
      </span>
      <span className="d4-ap-t">
        <span className="d4-sopt-title">{title}</span>
        <span className="d4-meta">{text}</span>
      </span>
      {checked ? (
        <span className="d4-ap-on" aria-hidden>
          <IconCheck />
          Em uso
        </span>
      ) : null}
    </label>
  );
}

/** Aparência (protótipo d4-s1.js `MAIN.aparencia`). O tema é o mesmo do menu do perfil. */
export function AppearanceD4() {
  const { theme, toggle } = useThemeV2();
  const pick = (next: "light" | "dark") => {
    if (next !== theme) toggle();
  };
  return (
    <div className="d4-cj-stack">
      <D4SettingsCard icon={IconPalette} title="Tema" meta="Muda na hora, em todas as telas">
        <div className="d4-ap-choices" role="radiogroup" aria-label="Tema">
          <Choice name="d4-theme" icon={IconSun} title="Claro" text="Fundo claro, bom para ambientes iluminados" checked={theme === "light"} onPick={() => pick("light")} />
          <Choice name="d4-theme" icon={IconMoon} title="Escuro" text="Menos brilho, bom à noite" checked={theme === "dark"} onPick={() => pick("dark")} />
        </div>
        <p className="d4-meta" role="status">
          Tema {theme === "dark" ? "escuro" : "claro"} em uso.
        </p>
      </D4SettingsCard>

      <D4SettingsCard icon={IconEye} title="Prévia" meta="É assim que listas e botões ficam com o tema escolhido">
        {/* Amostra parada: nomes de exemplo, sem ação. */}
        <div className="d4-ap-preview" role="img" aria-label="Amostra de lista e botões no tema em uso">
          {["Contato de exemplo", "Outro contato"].map((name, i) => (
            <div key={name} className="d4-ap-row">
              <D4Avatar name={name} size="md" srLabel={false} />
              <span className="d4-ap-t">
                <span className="d4-sopt-title">{name}</span>
                <span className="d4-meta">Cargo · última conversa</span>
              </span>
              <D4Badge tone={i ? "info" : "success"}>{i ? "Lead" : "Cliente"}</D4Badge>
            </div>
          ))}
          <div className="d4-ap-btns">
            <span className="d4-btn d4-btn-primary">Botão principal</span>
            <span className="d4-btn d4-cj-btn-soft">Secundário</span>
          </div>
        </div>
      </D4SettingsCard>
    </div>
  );
}
