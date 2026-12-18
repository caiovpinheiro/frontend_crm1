import { describe, expect, it } from "vitest";

import { placeCards } from "../card-columns";

const card = (height: number, column?: 1 | 2) => ({ height, wide: false, column });

describe("placeCards", () => {
  it("põe cada cartão na coluna mais curta, na ordem", () => {
    expect(placeCards([card(100), card(300), card(100), card(50)], 20)).toEqual([
      { column: 1, start: 0 },
      { column: 2, start: 0 },
      { column: 1, start: 120 },
      { column: 1, start: 240 },
    ]);
  });

  it("depois de um cartão largo as duas colunas recomeçam juntas", () => {
    expect(placeCards([card(100), card(200), { height: 50, wide: true }, card(10), card(10)], 20)).toEqual([
      { column: 1, start: 0 },
      { column: 2, start: 0 },
      { column: "all", start: 220 },
      { column: 1, start: 290 },
      { column: 2, start: 290 },
    ]);
  });

  it("cartão sozinho ocupa a linha toda", () => {
    expect(placeCards([card(80)], 20)).toEqual([{ column: "all", start: 0 }]);
  });

  it("cartão já colocado não troca de lado quando cresce", () => {
    expect(placeCards([card(500, 1), card(100, 2), card(100, 1)], 20)[2]).toEqual({ column: 1, start: 520 });
  });
});
