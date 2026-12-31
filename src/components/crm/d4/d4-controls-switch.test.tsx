/** @vitest-environment jsdom */
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { ButtonSwitch, ErrorSwitch, InputSwitch, LabelSwitch, SelectNativeSwitch, TextareaSwitch } from "./d4-controls-switch";

const html = (el: React.ReactElement) => render(el).container.innerHTML;
afterEach(cleanup);

describe("peças que trocam entre as duas interfaces", () => {
  it("na clássica o HTML é o do componente de sempre", () => {
    ui.d4 = false;
    const f = () => {};
    expect(html(<ButtonSwitch variant="outline" size="sm" className="gap-1" d4Icon d4ClassName="x">Ok</ButtonSwitch>)).toBe(html(<Button variant="outline" size="sm" className="gap-1">Ok</Button>));
    expect(html(<InputSwitch id="a" className="w-28" d4ClassName="x" />)).toBe(html(<Input id="a" className="w-28" />));
    expect(html(<TextareaSwitch id="a" rows={3} />)).toBe(html(<Textarea id="a" rows={3} />));
    expect(html(<LabelSwitch htmlFor="a" className="text-xs">Nome</LabelSwitch>)).toBe(html(<Label htmlFor="a" className="text-xs">Nome</Label>));
    expect(html(<ErrorSwitch id="e" role="alert" className="text-xs">Erro</ErrorSwitch>)).toBe('<p class="text-xs" id="e" role="alert">Erro</p>');
    expect(html(<SelectNativeSwitch id="s" className="h-8" value="b" onValueChange={f} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />)).toBe(
      html(<SelectNative id="s" className="h-8" value="b" onChange={f}><option value="a">A</option><option value="b">B</option></SelectNative>),
    );
  });

  it("na nova o botão usa a peça e guarda o comportamento", () => {
    ui.d4 = true;
    const clique = vi.fn();
    const { getByRole, rerender } = render(<ButtonSwitch type="button" onClick={clique}>Salvar</ButtonSwitch>);
    const b = () => getByRole("button");
    fireEvent.click(b());
    expect(clique).toHaveBeenCalledTimes(1);
    expect(b().className).toBe("d4-btn d4-btn-primary");
    rerender(<ButtonSwitch variant="outline" className="mt-2 bg-red-500">Cancelar</ButtonSwitch>);
    expect(b().className).toBe("d4-btn d4-btn-field mt-2");
    expect(b().dataset.size).toBe("md");
    rerender(<ButtonSwitch variant="destructive" disabled>Excluir</ButtonSwitch>);
    expect(b().dataset.variant).toBe("danger");
    expect((b() as HTMLButtonElement).disabled).toBe(true);
    rerender(<ButtonSwitch variant="ghost" size="sm" d4Icon aria-label="Remover" />);
    expect(b().dataset.variant).toBe("icon");
  });

  it("na nova o rótulo continua ligado ao campo", () => {
    ui.d4 = true;
    const { getByLabelText } = render(<><LabelSwitch htmlFor="n">Nome</LabelSwitch><InputSwitch id="n" className="w-28" /></>);
    expect(getByLabelText("Nome").className).toContain("d4-fld-ctl");
    expect(getByLabelText("Nome").className).not.toContain("w-28");
  });
});
