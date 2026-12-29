/** @vitest-environment jsdom */
/**
 * Mensagem com falha na nova interface (D4): o motivo volta a aparecer no balão
 * da produção (9d527c29, `message-bubble/bubble-meta.tsx`: `MetaSendErrorBalloon`)
 * e o reenvio continua a mesma chamada (`onResendMessage` com a mensagem).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { TooltipProvider } from "@/components/ui/tooltip";
import { summarizeSendErrorBody } from "@/lib/meta-error-catalog";
import { MessageBubble } from "../message-bubble";
import { makeMessage } from "./chat-test-utils";

afterEach(cleanup);

const sendError = "Meta API error (code 131047): Re-engagement message";

describe("falha de envio (D4)", () => {
  it("o balão explica o erro, com código e Copiar erro; Tentar de novo reenvia", async () => {
    const onResend = vi.fn();
    const message = makeMessage({ id: "f1", type: "outgoing", content: "Oi", status: "failed", sendError });
    render(
      <TooltipProvider>
        <MessageBubble message={message} onResendMessage={onResend} />
      </TooltipProvider>,
    );
    expect(screen.queryByText("Erro no envio (Meta)")).toBeNull();
    fireEvent.focus(screen.getByText(/Não enviada/));
    expect((await screen.findAllByText("Erro no envio (Meta)")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(summarizeSendErrorBody(sendError)).length).toBeGreaterThan(0);
    expect(screen.getAllByText("cód. 131047").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Copiar erro" }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onResend).toHaveBeenCalledWith(message);
  });
});
