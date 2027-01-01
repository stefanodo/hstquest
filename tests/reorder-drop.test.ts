import { describe, expect, test } from "vitest";
import { reorderByDrop } from "../src/lib/hst";

const ex = ["a", "b", "c", "d"].map((id, order) => ({ id, order }));
const ids = (list: { id: string }[]) => list.map((e) => e.id);

describe("drag and drop en Misión: arriba→abajo y abajo→arriba", () => {
  test("primero sobre el segundo baja una posición (el fallo reportado)", () => {
    expect(ids(reorderByDrop(ex, "a", "b"))).toEqual(["b", "a", "c", "d"]);
  });
  test("primero al último y último al primero", () => {
    expect(ids(reorderByDrop(ex, "a", "d"))).toEqual(["b", "c", "d", "a"]);
    expect(ids(reorderByDrop(ex, "d", "a"))).toEqual(["d", "a", "b", "c"]);
  });
  test("posición intermedia en ambos sentidos, order reindexado", () => {
    const down = reorderByDrop(ex, "a", "c");
    expect(ids(down)).toEqual(["b", "c", "a", "d"]);
    expect(down.map((e) => e.order)).toEqual([0, 1, 2, 3]);
    expect(ids(reorderByDrop(ex, "d", "b"))).toEqual(["a", "d", "b", "c"]);
  });
  test("soltar sobre sí mismo no cambia nada", () => {
    expect(ids(reorderByDrop(ex, "b", "b"))).toEqual(["a", "b", "c", "d"]);
  });
});

import { reorderByInsertion } from "../src/lib/hst";

describe("inserción entre tarjetas, no intercambio", () => {
  test("entre 1-2 y entre penúltima-última", () => {
    expect(ids(reorderByInsertion(ex, "d", "a", "after"))).toEqual(["a", "d", "b", "c"]);
    expect(ids(reorderByInsertion(ex, "a", "c", "after"))).toEqual(["b", "c", "a", "d"]);
  });
  test("primero a entre 3-4, último a entre 1-2", () => {
    expect(ids(reorderByInsertion(ex, "a", "c", "after"))).toEqual(["b", "c", "a", "d"]);
    expect(ids(reorderByInsertion(ex, "d", "b", "before"))).toEqual(["a", "d", "b", "c"]);
  });
  test("primera y última posición; resto conserva orden relativo", () => {
    expect(ids(reorderByInsertion(ex, "c", "a", "before"))).toEqual(["c", "a", "b", "d"]);
    const last = reorderByInsertion(ex, "b", "d", "after");
    expect(ids(last)).toEqual(["a", "c", "d", "b"]);
    expect(last.map((e) => e.order)).toEqual([0, 1, 2, 3]);
  });
});

import { resolveInsertionDrop } from "../src/lib/hst";

describe("drop solo si la caja intermedia apareció en pantalla", () => {
  test("soltar sin indicador mostrado no cambia nada", () => {
    expect(resolveInsertionDrop(ex, "a", { id: "c", position: "after" }, null)).toBeNull();
    expect(resolveInsertionDrop(ex, "a", null, null)).toBeNull();
  });
  test("indicador de otro destino no autoriza este drop", () => {
    expect(
      resolveInsertionDrop(ex, "a", { id: "c", position: "after" }, { id: "b", position: "after" })
    ).toBeNull();
    expect(
      resolveInsertionDrop(ex, "a", { id: "c", position: "after" }, { id: "c", position: "before" })
    ).toBeNull();
  });
  test("con indicador mostrado inserta en ese hueco", () => {
    const target = { id: "c", position: "after" } as const;
    expect(ids(resolveInsertionDrop(ex, "a", target, target)!)).toEqual(["b", "c", "a", "d"]);
  });
  test("con indicador al inicio y al final de la lista", () => {
    const first = { id: "a", position: "before" } as const;
    const last = { id: "d", position: "after" } as const;
    expect(ids(resolveInsertionDrop(ex, "c", first, first)!)).toEqual(["c", "a", "b", "d"]);
    expect(ids(resolveInsertionDrop(ex, "b", last, last)!)).toEqual(["a", "c", "d", "b"]);
  });
});
