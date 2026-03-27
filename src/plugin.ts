import type { BunPlugin } from "bun";
import { readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from "fs";
import { join, extname, basename } from "path";

const EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"];
const VIRTUAL_ID = "bun-fs-router:virtual";

function scanPages(dir: string, base = ""): { pattern: string; file: string }[] {
  const results: { pattern: string; file: string }[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...scanPages(fullPath, base + "/" + entry));
    } else if (EXTENSIONS.includes(extname(entry)) && (!entry.startsWith("_") || entry.match(/^_404|^_error/)) && !entry.startsWith(".")) {
      const name = basename(entry, extname(entry));
      const routePart = name === "index" ? base || "/" : base + "/" + name;
      const pattern = routePart.replace(/\[\.\.\.(\w+)\]/g, "*$1").replace(/\[(\w+)\]/g, ":$1");
      results.push({ pattern, file: fullPath });
    }
  }
  return results;
}

function scanLayouts(dir: string, base = ""): { prefix: string; file: string }[] {
  const results: { prefix: string; file: string }[] = [];
  for (const ext of EXTENSIONS) {
    const candidate = join(dir, `_layout${ext}`);
    if (existsSync(candidate)) { results.push({ prefix: base || "/", file: candidate }); break; }
  }
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...scanLayouts(fullPath, base + "/" + entry));
    }
  }
  return results;
}

function scanDirs(dir: string): string[] {
  const results = [dir];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...scanDirs(fullPath));
    }
  }
  return results;
}

export function fsRouterPlugin(pagesDir = join(process.cwd(), "pages")): BunPlugin {
  return {
    name: "bun-fs-router",
    setup(build) {
      build.onResolve({ filter: /^bun-fs-router:virtual$/ }, () => ({
        path: VIRTUAL_ID,
        namespace: "fs-router-virtual",
      }));

      build.onLoad({ filter: /.*/, namespace: "fs-router-virtual" }, () => {
        mkdirSync(pagesDir, { recursive: true });
        const routes = scanPages(pagesDir);
        const layouts = scanLayouts(pagesDir);

        const sentinel = join(pagesDir, ".routes.ts");
        if (!existsSync(sentinel)) {
          writeFileSync(sentinel, "// route graph change sentinel\n");
        }
        const sentinelImport = `import ${JSON.stringify(sentinel)};`;

        const pageImports = routes
          .map((r, i) => `import * as _p${i} from ${JSON.stringify(r.file)};`)
          .join("\n");

        const layoutImports = layouts
          .map((l, i) => `import * as _l${i} from ${JSON.stringify(l.file)};`)
          .join("\n");

        const pageEntries = routes
          .map((r, i) => `  [${JSON.stringify(r.pattern)}, { mod: _p${i} }]`)
          .join(",\n");

        const layoutEntries = layouts
          .map((l, i) => `  [${JSON.stringify(l.prefix)}, _l${i}.default]`)
          .join(",\n");

        const accepts = [
          ...routes.map((r, i) =>
            `import.meta.hot.accept(${JSON.stringify(r.file)}, m => { pages[${i}][1].mod = m; cb.onUpdate?.(); });`
          ),
          ...layouts.map((l, i) =>
            `import.meta.hot.accept(${JSON.stringify(l.file)}, m => { layouts[${i}][1] = m.default; cb.onUpdate?.(); });`
          ),
        ].join("\n");

        return {
          loader: "js",
          watchDirs: scanDirs(pagesDir),
          watchFiles: [
            sentinel,
            ...routes.map((route) => route.file),
            ...layouts.map((layout) => layout.file),
          ],
          contents: `
${sentinelImport}
${pageImports}
${layoutImports}

export const cb = { onUpdate: null };
export const pages = [
${pageEntries}
];
export const layouts = [
${layoutEntries}
];

${accepts}
`,
        };
      });
    },
  };
}

// Default export: plain plugin object for bunfig.toml usage
export default fsRouterPlugin();
