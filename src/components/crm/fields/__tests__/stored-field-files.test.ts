import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ apiUrl: (p: string) => `https://api.test${p}` }));

import { resolveStoredFieldFiles } from "@/components/crm/fields/custom-field-row";

describe("resolveStoredFieldFiles", () => {
  it("lê o JSON do tipo Documento (anexos do WhatsApp Flow)", () => {
    const v = JSON.stringify([
      { url: "/api/storage/o1/inbound-media/in-1.pdf", name: "boletim.pdf", mimeType: "application/pdf" },
      { url: "/api/storage/o1/inbound-media/in-2.bin", name: "print", mimeType: "image/jpeg" },
    ]);
    expect(resolveStoredFieldFiles(v)).toEqual([
      { href: "https://api.test/api/storage/o1/inbound-media/in-1.pdf", kind: "file", name: "boletim.pdf" },
      { href: "https://api.test/api/storage/o1/inbound-media/in-2.bin", kind: "image", name: "print" },
    ]);
  });

  it("mantém a URL única de arquivo e ignora texto comum", () => {
    expect(resolveStoredFieldFiles("/api/storage/o1/x/foto.png")[0]?.kind).toBe("image");
    expect(resolveStoredFieldFiles("João da Silva")).toEqual([]);
    expect(resolveStoredFieldFiles("[não é json")).toEqual([]);
  });
});
