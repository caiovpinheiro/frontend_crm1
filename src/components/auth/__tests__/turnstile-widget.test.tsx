/** @vitest-environment jsdom */
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("TurnstileWidget (captcha opcional do cadastro)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    document.head.querySelectorAll("script[src*='turnstile']").forEach((s) => s.remove());
  });

  it("sem NEXT_PUBLIC_TURNSTILE_SITE_KEY não renderiza nem carrega script", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    const { TurnstileWidget } = await import("../turnstile-widget");
    const { container } = render(<TurnstileWidget onToken={() => {}} />);
    expect(container.innerHTML).toBe("");
    expect(document.head.querySelector("script[src*='turnstile']")).toBeNull();
  });

  it("com a chave carrega o script da Cloudflare e renderiza o widget", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site-key-teste");
    const { TurnstileWidget } = await import("../turnstile-widget");
    const onToken = vi.fn();
    render(<TurnstileWidget onToken={onToken} />);
    const script = document.head.querySelector<HTMLScriptElement>("script[src*='turnstile']");
    expect(script?.src).toContain("challenges.cloudflare.com/turnstile");
    const renderFn = vi.fn((_el: HTMLElement, opts: { callback: (t: string) => void }) => {
      opts.callback("tok-1");
      return "w1";
    });
    window.turnstile = { render: renderFn, reset: vi.fn(), remove: vi.fn() };
    script?.onload?.(new Event("load"));
    await vi.waitFor(() => expect(onToken).toHaveBeenCalledWith("tok-1"));
    expect(renderFn.mock.calls[0][1]).toMatchObject({ sitekey: "site-key-teste" });
    delete window.turnstile;
  });
});
