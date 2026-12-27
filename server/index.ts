import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";

/* Entrada Docker/local: API + frontend compilado (dist/) en un puerto. */
const app = createApp();
const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "..", "..", "dist");
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(join(dist, "index.html")));
}
const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`HST Quest escuchando en http://localhost:${port}`));
