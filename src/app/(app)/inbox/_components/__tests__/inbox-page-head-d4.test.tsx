/** @vitest-environment jsdom */
/**
 * Cabeçalho da Inbox na nova interface: resumo das filas (pílula no computador, texto no celular)
 * e "Atualizar fila" sempre à vista (computador e celular).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/crm/d4/d4-cmdk", () => ({ D4Cmdk: () => null }));
vi.mock("@/components/crm/page-header", () => ({
  usePublishStickyChromeHeight: () => {},
  PAGE_HEADER_STICKY_ATTR: "data-page-header-sticky",
}));

import { InboxPageHeadD4 } from "../inbox-page-head-d4";

afterEach(cleanup);

const summary = { entrada: 1139, esperando: 2, erro: 12345 };

describe.each([false, true])("InboxPageHeadD4 (celular: %s)", (mobile) => {
  it("resumo das filas à vista: pílula no computador, texto embaixo do título no celular", () => {
    const { container } = render(
      <InboxPageHeadD4 mobile={mobile} title="Inbox" summary={summary} onRefresh={() => {}} refreshing={false} />,
    );
    if (mobile) {
      expect(container.querySelector(".d4-ph-sub")?.textContent).toBe(
        "1.139 na Entrada · 2 aguardando resposta · 12.345 com erro",
      );
      expect(container.querySelector(".d4-psum")).toBeNull();
      return;
    }
    expect(container.querySelector(".d4-ph-sub")).toBeNull();
    const items = [...container.querySelectorAll(".d4-psum > .d4-psum-i")];
    expect(items.map((i) => i.querySelector("strong")?.textContent)).toEqual(["1.139", "2", "12.345"]);
    expect(container.querySelector(".d4-psum")?.textContent).toBe(
      "1.139 na Entrada, 2 aguardando resposta, 12.345 com erro",
    );
  });

  it("sem contagens: sem resumo, e o Atualizar continua", () => {
    const { container } = render(<InboxPageHeadD4 mobile={mobile} title="Inbox" onRefresh={() => {}} refreshing={false} />);
    expect(container.querySelector(".d4-psum, .d4-ph-sub")).toBeNull();
    expect(screen.getByRole("button", { name: "Atualizar fila" })).toBeTruthy();
  });

  it("Atualizar chama a função; enquanto atualiza fica desligado, girando e avisado", () => {
    const onRefresh = vi.fn();
    const { rerender } = render(
      <InboxPageHeadD4 mobile={mobile} title="Inbox" onRefresh={onRefresh} refreshing={false} />,
    );
    const button = screen.getByRole("button", { name: "Atualizar fila" }) as HTMLButtonElement;
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toBe("");

    rerender(<InboxPageHeadD4 mobile={mobile} title="Inbox" onRefresh={onRefresh} refreshing />);
    expect(button.disabled).toBe(true);
    expect(button.querySelector("svg")?.classList.contains("animate-spin")).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("Sincronizando conversas");
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
