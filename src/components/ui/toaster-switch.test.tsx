/** @vitest-environment jsdom */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const active = vi.hoisted(() => ({ d4: false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => active.d4 }));

import { ToasterSwitch } from "./toaster-switch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("ToasterSwitch", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("clássica: renderiza o Toaster de sempre, no mesmo lugar, e nada da D4", () => {
    active.d4 = false;
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    act(() => root.render(<ToasterSwitch><i data-testid="classic" /></ToasterSwitch>));
    expect(host.innerHTML).toBe('<i data-testid="classic"></i>');
    expect(document.querySelector(".d4-toast-host")).toBeNull();
    act(() => root.unmount());
  });

  it("D4: monta o Toaster da D4 e não o clássico", () => {
    active.d4 = true;
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    act(() => root.render(<ToasterSwitch><i data-testid="classic" /></ToasterSwitch>));
    expect(host.querySelector("[data-testid=classic]")).toBeNull();
    expect(document.querySelectorAll(".d4-toast-host")).toHaveLength(1);
    act(() => root.unmount());
    expect(document.querySelector(".d4-toast-host")).toBeNull();
  });
});
