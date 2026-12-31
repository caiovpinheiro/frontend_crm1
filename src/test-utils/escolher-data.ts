import { fireEvent, within } from "@testing-library/react";

/**
 * Escolhe um dia (e a hora, se vier) num campo de data, seja ele o nativo do
 * navegador ou o calendário do app. Assim o MESMO teste vale antes e depois da
 * troca do campo, e o que ele confere é só o valor gravado.
 * `valor`: "aaaa-mm-dd" ou "aaaa-mm-ddThh:mm"; vazio limpa.
 */
export function escolherData(campo: HTMLElement, valor: string) {
  if (campo instanceof HTMLInputElement) {
    fireEvent.change(campo, { target: { value: valor } });
    return;
  }
  const [dia, hora] = valor.split("T");
  fireEvent.click(campo);
  const cal = document.querySelector<HTMLElement>("[data-date-picker-portal]")!;
  const botao = (name: string) => within(cal).getByRole("button", { name, hidden: true });
  if (!dia) {
    fireEvent.click(botao("Limpar"));
    return;
  }
  const [longe, digitavel] = [Math.abs(Number(cal.querySelector<HTMLElement>("[data-iso]")!.dataset.iso!.slice(0, 4)) - Number(dia.slice(0, 4))) > 5, cal.querySelector<HTMLInputElement>('input[inputmode="numeric"]')];
  if (longe && digitavel) {
    fireEvent.change(digitavel, { target: { value: dia.split("-").reverse().join("/") } });
    fireEvent.keyDown(digitavel, { key: "Enter" });
  }
  const alvo = () => cal.querySelector<HTMLElement>(`[data-iso="${dia}"]`);
  for (let i = 0; i < 1200 && cal.isConnected && !alvo(); i++) {
    const visivel = cal.querySelector<HTMLElement>("[data-iso]")!.dataset.iso!;
    fireEvent.click(botao(visivel < dia ? "Próximo mês" : "Mês anterior"));
  }
  if (cal.isConnected) fireEvent.click(alvo()!);
  if (hora) {
    const relogio = campo.closest("[data-d4-date]")!.querySelector<HTMLInputElement>('input[type="time"]')!;
    fireEvent.change(relogio, { target: { value: hora } });
  }
}
