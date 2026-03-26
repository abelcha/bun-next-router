import { serve } from "bun";
import { FSRouter } from "../../src/server";
import { join } from "path";
import shell from "./shell.html";

const router = new FSRouter({ dir: join(import.meta.dir, "../pages") }, shell);

const server = serve({
  routes: { 
    "/*": router.handler 
  },
  development: process.env.NODE_ENV !== "production" && { hmr: true, console: true },
});

console.log(`🚀 Server running at ${server.url}`);
