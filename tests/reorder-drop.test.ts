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
