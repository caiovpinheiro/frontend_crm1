/** @vitest-environment jsdom */
/**
 * Painéis da navegação D4: sino vazio (D4Empty), contagem de não lidas e
 * "Marcar todas"; cartão da conta abre o status num menu.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconSparkles } from "@tabler/icons-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/layout/update-banner", () => ({ openChangelog: vi.fn(), useAppUpdates: vi.fn() }));

import { NavAccountBody, NavAccountCard, NavNotificationsHead, NavNotificationsList, type D4NotificationsState } from "../nav-d4-panels";

afterEach(cleanup);

const markAll = vi.fn();
const run = vi.fn();
beforeEach(() => {
  markAll.mockReset();
  run.mockReset();
});

const state = (unread: boolean[]): D4NotificationsState => ({
  items: unread.map((u, i) => ({ id: `n${i}`, icon: IconSparkles, text: `Aviso ${i}`, meta: "agora", unread: u, run })),
  unread: unread.filter(Boolean).length,
  markAll,
});

function Bell({ s }: { s: D4NotificationsState }) {
  return (
    <>
      <NavNotificationsHead state={s} titleId="t" />
      <NavNotificationsList state={s} onClose={() => {}} />
    </>
  );
}

describe("sino", () => {
  it("vazio: 'Nenhuma notificação' e o botão desligado", () => {
    render(<Bell s={state([])} />);
    expect(screen.getByRole("heading", { name: "Nenhuma notificação" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Marcar todas/ }).hasAttribute("disabled")).toBe(true);
  });

  it("conta as não lidas; tudo lido diz 'Tudo lido'", () => {
    const { unmount } = render(<Bell s={state([true, false])} />);
    expect(screen.getByText("1 não lida")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Marcar todas/ }));
    expect(markAll).toHaveBeenCalledTimes(1);
    unmount();
    render(<Bell s={state([false])} />);
    expect(screen.getByText("Tudo lido")).toBeTruthy();
  });

  it("clicar no item executa a ação dele", () => {
    render(<Bell s={state([true])} />);
    fireEvent.click(screen.getByRole("button", { name: /Aviso 0/ }));
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("cartão da conta", () => {
  it("'Conta atual' só aparece para quem pode trocar de conta", () => {
    const p = { orgName: "Clínica Sorriso", onSwitchOrg: vi.fn(), theme: "light" as const, onToggleTheme: vi.fn(), onNavigate: vi.fn(), onLogout: vi.fn() };
    const { rerender } = render(<NavAccountBody {...p} canSwitchOrg />);
    expect(screen.getByText("Conta atual").nextElementSibling?.textContent).toBe("Clínica Sorriso");
    rerender(<NavAccountBody {...p} canSwitchOrg={false} />);
    expect(screen.queryByText("Conta atual")).toBeNull();
    expect(screen.queryByText(/dado pendente/i)).toBeNull();
  });

  it("mostra papel e presença e abre as opções de status", () => {
    const onStatus = vi.fn();
    render(<NavAccountCard titleId="me" displayName="Ana Souza" role="MANAGER" status="ONLINE" onStatus={onStatus} />);
    const card = screen.getByRole("button", { name: "Ana Souza" });
    expect(card.textContent).toContain("Gestor · Online");
    fireEvent.click(card);
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Ausente/ }));
    expect(onStatus).toHaveBeenCalledWith("AWAY");
  });
});
