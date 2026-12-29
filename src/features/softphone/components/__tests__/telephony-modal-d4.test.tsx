/** @vitest-environment jsdom */
/** Telefonia IP: na nova interface abre em Integração (protótipo); na atual, em Usuários, como sempre. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("../telefonia/tab-integracao", () => ({ TabIntegracao: () => <p>painel integração</p> }));
vi.mock("../telefonia/tab-usuarios", () => ({ TabUsuarios: () => <p>painel usuários</p> }));
vi.mock("../telefonia/tab-pbx", () => ({ TabPbx: () => <p>painel pbx</p> }));

import { TelephonyModal } from "../telefonia/telephony-modal";

afterEach(() => cleanup());

describe("TelephonyModal", () => {
  it("nova interface abre em Integração", () => {
    h.d4 = true;
    render(<TelephonyModal />);
    expect(screen.getByText("painel integração")).toBeTruthy();
    expect(screen.queryByText("painel usuários")).toBeNull();
  });

  it("interface atual continua abrindo em Usuários", () => {
    h.d4 = false;
    render(<TelephonyModal />);
    expect(screen.getByText("painel usuários")).toBeTruthy();
    expect(screen.queryByText("painel integração")).toBeNull();
  });
});
