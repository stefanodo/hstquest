/* Escribe la especificación OpenAPI generada desde los DTOs del backend.
   Paso 1 de `npm run generate:api`; el paso 2 genera los tipos TS del
   frontend con openapi-typescript. */
import { writeFileSync } from "node:fs";
import { openApiDocument } from "../server/openapi.js";

writeFileSync(new URL("../openapi.json", import.meta.url), JSON.stringify(openApiDocument(), null, 2) + "\n");
console.log("openapi.json escrito desde los DTOs del backend");
