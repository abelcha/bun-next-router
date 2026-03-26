# bun-fs-router

File-system based router for Bun fullstack apps. Next.js-style routing with HMR, layouts, and zero config.

## Install

```sh
bun add bun-fs-router
```

## Setup

**1. Register the plugin in `bunfig.toml`**

```toml
[serve.static]
plugins = ["bun-fs-router/src/plugin.ts"]
```

**2. Create an HTML shell**

```html
<!-- src/shell.html -->
<html>
  <body>
    <div id="root"></div>
    <script type="module" src="./entry.tsx"></script>
  </body>
</html>
```

**3. Mount the router**

```tsx
// src/entry.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Router } from "bun-fs-router";

const root = import.meta.hot.data.root ??= createRoot(document.getElementById("root")!);
root.render(<StrictMode><Router /></StrictMode>);
```

**4. Start the server**

```ts
// src/index.ts
import { serve } from "bun";
import shell from "./shell.html";

serve({ routes: { "/*": shell } });
```

```sh
bun --hot src/index.ts
```

## File conventions

```
pages/
├── index.tsx          →  /
├── settings.tsx       →  /settings
├── _layout.tsx        →  wraps all pages
└── blog/
    ├── index.tsx      →  /blog
    ├── [slug].tsx     →  /blog/:slug
    └── _layout.tsx    →  wraps /blog/* pages
```

- `_layout.tsx` — wraps child pages. Receives `{ children, params }`.
- `[param].tsx` — dynamic segment. Receives `{ params: { param: string } }`.
- Files prefixed with `_` or `.` are ignored as routes.

## Page API

```tsx
// pages/blog/[slug].tsx
export default function BlogPost({ params }: { params: { slug: string } }) {
  return <h1>{params.slug}</h1>;
}
```

## Layout API

Layouts receive `children` (the page) and `params` from the matched route.

```tsx
// pages/_layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav><a href="/">Home</a></nav>
      {children}
    </>
  );
}
```

Layouts nest — `pages/_layout.tsx` wraps `pages/blog/_layout.tsx` wraps the page.

## Programmatic navigation

```tsx
import { navigate } from "bun-fs-router";

navigate.current("/settings");
```

## New-page HMR

Adding or deleting a page is picked up automatically. Wire the watcher in your server:

```ts
import { watch, readdirSync } from "fs";
import { join } from "path";

const PAGES_DIR = join(import.meta.dir, "../pages");
const SENTINEL = join(PAGES_DIR, ".routes.ts");

function pageFiles(dir: string) {
  return readdirSync(dir, { recursive: true })
    .filter((f): f is string => typeof f === "string" && !f.startsWith("."))
    .sort().join("\n");
}

let known = pageFiles(PAGES_DIR);
watch(PAGES_DIR, { recursive: true }, (_, f) => {
  if (!f || f.startsWith(".")) return;
  const current = pageFiles(PAGES_DIR);
  if (current === known) return;
  known = current;
  Bun.write(SENTINEL, Date.now().toString());
});
```

## Demo

```sh
cd demo && bun install && bun dev
```
