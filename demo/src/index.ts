import { serve } from "bun";
import { fsRouter } from "../../src/server";
import { join } from "path";
import shell from "./shell.html";

const PAGES_DIR = join(import.meta.dir, "../pages");

const router = fsRouter({ pagesDir: PAGES_DIR });

const server = serve({
  routes: { 
    "/*": router.getHandler(shell) 
  },
  development: process.env.NODE_ENV !== "production" && { hmr: true, console: true },
});

console.log(`🚀 Server running at ${server.url}`);
