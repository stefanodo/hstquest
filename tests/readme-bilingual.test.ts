import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const pkg = JSON.parse(read("package.json")) as { version: string };

describe("README bilingüe (inglés principal, español enlazado)", () => {
  test("existen README.md en inglés y README.es.md en español, enlazados entre sí al principio", () => {
    expect(existsSync(join(root, "README.md"))).toBe(true);
    expect(existsSync(join(root, "README.es.md"))).toBe(true);
    const en = read("README.md");
    const es = read("README.es.md");
    expect(en.slice(0, 300)).toContain("[Español](README.es.md)");
    expect(es.slice(0, 300)).toContain("[English](README.md)");
    expect(en).toContain("## Table of contents");
    expect(es).toContain("## Tabla de contenidos");
  });

  test("ambos anuncian la misma versión del release", () => {
    expect(read("README.md")).toContain(`v${pkg.version}`);
    expect(read("README.es.md")).toContain(`v${pkg.version}`);
  });

  test("ambos declaran el mismo número de tests y la misma cobertura medida", () => {
    const en = read("README.md");
    const es = read("README.es.md");
    const testCounts = (text: string) =>
      [...text.matchAll(/(\d+) tests/g)].map((m) => m[1]);
    expect(testCounts(en).length).toBeGreaterThan(0);
    expect(new Set(testCounts(en))).toEqual(new Set(testCounts(es)));
    expect(en).toContain("92.71 %");
    expect(en).toContain("94.21 %");
    expect(es).toContain("92,71 %");
    expect(es).toContain("94,21 %");
  });

  test("ambos tienen las mismas secciones principales y la licencia de escaparate", () => {
    const headings = (text: string) =>
      text.split("\n").filter((line) => line.startsWith("## ")).length;
    expect(headings(read("README.md"))).toBe(headings(read("README.es.md")));
    expect(read("README.md")).toContain("All rights reserved");
    expect(read("README.es.md")).toContain("Todos los derechos reservados");
    // Sin fichero LICENSE, GitHub muestra la licencia del repo vacía.
    expect(existsSync(join(root, "LICENSE"))).toBe(true);
    const licence = read("LICENSE");
    expect(licence).toContain("Stefano Dell'Olio Prada");
    expect(licence).toContain("All rights reserved");
    expect(licence).toContain("No licence is granted");
    expect(read("README.md")).toContain("[LICENSE](LICENSE)");
    expect(read("README.es.md")).toContain("[LICENSE](LICENSE)");
  });
});
