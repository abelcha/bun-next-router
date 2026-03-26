import { serve } from "bun";
import { watch, readdirSync } from "fs";
import { join } from "path";
import shell from "./shell.html";

const PAGES_DIR = join(import.meta.dir, "../pages");
const SENTINEL = join(PAGES_DIR, ".routes.ts");

function pageFiles(dir: string): string {
  return readdirSync(dir, { recursive: true })
    .filter((f): f is string => typeof f === "string" && !f.startsWith("."))
    .sort()
    .join("\n");
}

let knownPages = pageFiles(PAGES_DIR);

const watcher = watch(PAGES_DIR, { recursive: true }, (_, filename) => {
  if (!filename || filename.startsWith(".")) return;
  const current = pageFiles(PAGES_DIR);
  if (current === knownPages) return;
  knownPages = current;
  Bun.write(SENTINEL, Date.now().toString());
});

process.on("exit", () => watcher.close());

const server = serve({
  routes: { "/*": shell },
  development: process.env.NODE_ENV !== "production" && { hmr: true, console: true },
});

console.log(`🚀 Server running at ${server.url}`);
