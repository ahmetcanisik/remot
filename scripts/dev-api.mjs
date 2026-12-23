import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(resolve(".env.local"));
loadEnvFile(resolve(".env"));

// Explicitly mark local API dev mode (never set on Vercel production/preview)
if (!process.env.VERCEL_ENV && process.env.NODE_ENV !== "production") {
  process.env.REMOT_LOCAL_DEV = "1";
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      specifier.endsWith(".js") &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentDir = dirname(fileURLToPath(context.parentURL));
      const jsPath = resolve(parentDir, specifier);
      if (!existsSync(jsPath)) {
        const tsPath = jsPath.slice(0, -3) + ".ts";
        if (existsSync(tsPath)) {
          return nextResolve(pathToFileURL(tsPath).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { default: handler } = await import("../api/index.ts");

const port = Number(process.env.API_PORT || 3001);
const server = createServer((req, res) => {
  void handler(req, res);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`remot API listening on http://127.0.0.1:${port} (localAdmin=${process.env.REMOT_LOCAL_DEV === "1"})`);
});
