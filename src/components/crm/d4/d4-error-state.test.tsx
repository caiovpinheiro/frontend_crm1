/** @vitest-environment jsdom */
/** Erros genéricos na D4: 500, sem conexão e sessão expirada viram o estado de erro padrão. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.fn();
vi.mock("@/lib/sign-out-to-login", () => ({ signOutToLogin: () => signOut() }));

import { ApiError } from "@/lib/api";
import { D4ErrorState, d4ErrorKind } from "./d4-error-state";

afterEach(cleanup);
beforeEach(() => {
  signOut.mockReset();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

describe("d4ErrorKind", () => {
  it("sem conexão vence; 401 é sessão; o resto é servidor", () => {
    expect(d4ErrorKind(new Error("x"), false)).toBe("offline");
    expect(d4ErrorKind(new ApiError("expirou", 401), true)).toBe("session");
    expect(d4ErrorKind(new ApiError("falhou", 500), true)).toBe("server");
    expect(d4ErrorKind(new Error("x"), true)).toBe("server");
  });
});

describe("D4ErrorState", () => {
  it("500: alerta com Tentar de novo", () => {
    const onRetry = vi.fn();
    render(<D4ErrorState error={new ApiError("falhou", 500)} onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain("Algo deu errado");
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("sem conexão: texto próprio e Tentar de novo", () => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    render(<D4ErrorState error={new Error("fetch failed")} onRetry={() => {}} />);
    expect(screen.getByText("Sem conexão com a internet")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });

  it("sessão expirada: Entrar de novo leva ao login", () => {
    render(<D4ErrorState error={new ApiError("expirou", 401)} onRetry={() => {}} />);
    expect(screen.getByText("Sua sessão expirou")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Entrar de novo" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
