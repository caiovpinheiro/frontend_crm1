/** @vitest-environment jsdom */
/** Telefonia IP: abre em Usuários nas duas interfaces, como na produção. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("../telefonia/tab-integracao", () => ({ TabIntegracao: () => <p>painel integração</p> }));
vi.mock("../telefonia/tab-usuarios", () => ({ TabUsuarios: () => <p>painel usuários</p> }));
vi.mock("../telefonia/tab-pbx", () => ({ TabPbx: () => <p>painel pbx</p> }));

import { TelephonyModal } from "../telefonia/telephony-modal";

afterEach(() => cleanup());

it.each([true, false])("abre em Usuários (nova interface: %s)", (d4) => {
  h.d4 = d4;
  render(<TelephonyModal />);
  expect(screen.getByText("painel usuários")).toBeTruthy();
  expect(screen.queryByText("painel integração")).toBeNull();
});
