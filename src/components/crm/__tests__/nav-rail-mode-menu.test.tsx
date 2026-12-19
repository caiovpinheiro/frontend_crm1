/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import type { NavRailMode } from "@/hooks/use-nav-rail-mode";
import { railMenuKeys } from "../nav-rail-menu-keys";
import { NavRailModeMenu } from "../nav-rail-mode-menu";

afterEach(cleanup);

function Host({ canExpand = true }: { canExpand?: boolean }) {
  const [mode, setMode] = useState<NavRailMode>("hybrid");
  return <NavRailModeMenu mode={mode} canExpand={canExpand} onChange={setMode} />;
}
const checked = () => screen.getAllByRole("menuitemradio").find((b) => b.getAttribute("aria-checked") === "true");

describe("NavRailModeMenu", () => {
  it("as setas trocam o modo, dão a volta e levam o foco", () => {
    render(<Host />);
    checked()!.focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(checked()!.textContent).toBe("Expandida");
    expect(document.activeElement).toBe(checked());
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(checked()!.textContent).toBe("Compacta");
  });

  it("em tela estreita, pula a Expandida", () => {
    render(<Host canExpand={false} />);
    checked()!.focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(checked()!.textContent).toBe("Compacta");
  });
});

describe("railMenuKeys", () => {
  it("setas andam pelos itens e entram no modo escolhido; Esc fecha e devolve o foco", () => {
    let closed = 0;
    render(
      <>
        <button type="button" id="conta" onClick={() => closed++}>conta</button>
        <div role="menu" aria-labelledby="conta" onKeyDown={railMenuKeys.onKeyDown}>
          <button type="button" role="menuitem">Meu perfil</button>
          <Host />
          <button type="button" role="menuitem">Sair</button>
        </div>
      </>,
    );
    screen.getByText("Meu perfil").focus();
    const down = () => fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    down();
    expect(document.activeElement?.textContent).toBe("Híbrida");
    down();
    expect(document.activeElement?.textContent).toBe("Sair");
    down();
    expect(document.activeElement?.textContent).toBe("Meu perfil");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(closed).toBe(1);
    expect(document.activeElement?.id).toBe("conta");
  });
});
