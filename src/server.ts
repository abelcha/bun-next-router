import { watch, readdirSync } from "fs";
import { join } from "path";

class FSRouterClass {
  constructor(private options: { pagesDir?: string } = {}) {}

  getHandler(shell: any) {
    const pagesDir = this.options.pagesDir || join(process.cwd(), "pages");
    const sentinel = join(pagesDir, ".routes.ts");

    function pageFiles(dir: string) {
      try {
        return readdirSync(dir, { recursive: true })
          .filter((f): f is string => typeof f === "string" && !f.startsWith("."))
          .sort().join("\n");
      } catch { return ""; }
    }

    let known = pageFiles(pagesDir);
    
    // Start watcher for hot-reloading new files only in development
    if (process.env.NODE_ENV !== "production") {
      try {
        watch(pagesDir, { recursive: true }, (_, f) => {
          if (!f || f.startsWith(".")) return;
          const current = pageFiles(pagesDir);
          if (current === known) return;
          known = current;
          Bun.write(sentinel, Date.now().toString());
        });
      } catch (e) {
        console.warn("FSRouter: File watcher could not be started", e);
      }
    }

    // Return the shell directly, as Bun's routing will handle serving it
    return shell;
  }
}

export function fsRouter(options?: { pagesDir?: string }) {
  return new FSRouterClass(options);
}
