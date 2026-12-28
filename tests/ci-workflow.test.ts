import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const workflowPath = join(root, ".github/workflows/ci.yml");
const workflow = existsSync(workflowPath)
  ? readFileSync(workflowPath, "utf8")
  : "";

describe("CI de GitHub Actions (.github/workflows/ci.yml)", () => {
  test("el workflow existe y se llama CI", () => {
    expect(existsSync(workflowPath)).toBe(true);
    expect(workflow).toContain("name: CI");
  });

  test("corre en cada PR hacia main y develop y en push a develop", () => {
    expect(workflow).toContain("pull_request:");
    expect(workflow).toContain("branches: [main, develop]");
    expect(workflow).toContain("push:");
    expect(workflow).toContain("branches: [develop]");
  });

  test("el job se llama «Tests and builds», el check que se marca obligatorio", () => {
    expect(workflow).toContain("name: Tests and builds");
    expect(workflow).toContain("runs-on: ubuntu-latest");
  });

  test("permisos mínimos: solo lectura del contenido", () => {
    expect(workflow).toContain("permissions:");
    expect(workflow).toContain("contents: read");
    expect(workflow).not.toContain("contents: write");
  });

  test("instala con npm ci y caché de npm, y corre tests y builds web y servidor", () => {
    expect(workflow).toContain("actions/checkout@v4");
    expect(workflow).toContain("actions/setup-node@v4");
    expect(workflow).toContain("cache: npm");
    expect(workflow).toContain("run: npm ci");
    expect(workflow).toContain("run: npm test");
    expect(workflow).toContain("run: npm run build");
    expect(workflow).toContain("run: npm run build:server");
  });
});
