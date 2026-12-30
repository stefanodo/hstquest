import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { landing as es } from "../src/i18n/locales/es/landing";
import { landing as en } from "../src/i18n/locales/en/landing";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("landing: Boost +10/+20 y Pro en la última actualización", () => {
  test("ES anuncia Boost, solo 15RM habitual y Pro personalizable", () => {
    expect(es.update.title).toContain("Boost +10 %");
    expect(es.update.title).toContain("Boost +20 %");
    expect(es.update.pitch).toContain("15RM habitual");
    expect(es.update.pitch).toContain("peso que actualmente levantas");
    expect(es.update.pitch).toContain("progresión realista y sin forzar");
    expect(es.update.cards[2].tag).toBe("Método Pro");
    expect(es.update.cards[2].text).toContain("personaliza");
    expect(es.update.note).toContain("Disponible desde este momento");
  });

  test("EN anuncia Boost, usual 15RM y Pro customizable", () => {
    expect(en.update.title).toContain("Boost +10%");
    expect(en.update.title).toContain("Boost +20%");
    expect(en.update.pitch).toContain("usual 15RM");
    expect(en.update.pitch).toContain("weight you currently lift");
    expect(en.update.pitch).toContain("realistic progression");
    expect(en.update.cards[2].tag).toBe("Pro method");
    expect(en.update.note).toContain("Available right now");
  });

  test("la sección se pinta en la landing y el meta la anuncia", () => {
    const landing = readFileSync(join(root, "src/pages/Landing.tsx"), "utf8");
    expect(landing).toContain('id="boost"');
    expect(readFileSync(join(root, "index.html"), "utf8")).toContain("Boost +10 %");
    expect(readFileSync(join(root, "en.html"), "utf8")).toContain("Boost +10%");
  });
});
