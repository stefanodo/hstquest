import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Compartir rutina: QR bonito además del enlace, web e iOS", () => {
  const web = read("src/components/ShareRoutine.tsx");
  assert.match(web, /QRCode\.toDataURL\(link/);
  assert.match(web, /shareQr/);
  const ios = read("ios/HSTQuest/Views/ShareRoutineView.swift");
  assert.match(ios, /qrCodeGenerator/);
  assert.match(read("ios/HSTQuest/Views/MisionView.swift"), /ShareRoutineView\(\)/);
  assert.match(read("ios/HSTQuest/Views/AjustesView.swift"), /ShareRoutineView\(\)/);
});
