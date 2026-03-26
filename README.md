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
import { FSRouter } from "bun-fs-router";
import shell from "./shell.html";

const router = new FSRouter({ dir: import.meta.dir + "/pages" }, shell);

serve({ 
  routes: { 
    "/*": router.handler 
  } 
});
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
├── _404.tsx           →  Custom 404 Not Found page
├── _error.tsx         →  Custom Error Boundary fallback
└── docs/
    └── [...slug].tsx  →  Catch-all route (/docs/a/b/c)
```

- `_layout.tsx` — wraps child pages. Receives `{ children, params }`.
- `_404.tsx` — rendered when no route matches.
- `_error.tsx` — rendered when a page errors (Error Boundary).
- `[param].tsx` — dynamic segment. Receives `{ params: { param: string } }`.
- `[...slug].tsx` — catch-all segment. Matches deep nested routes.
- Files prefixed with `_` or `.` are ignored as routes (except for `_layout`, `_404`, and `_error`).

## Navigation & Links

For standard internal navigation without triggering a full page reload, use the `<Link>` component:

```tsx
import { Link } from "bun-fs-router";

export default function Nav() {
  return <Link href="/settings">Settings</Link>;
}
```

For imperative / programmatic navigation, use `navigate.current()`:

```tsx
import { navigate } from "bun-fs-router";

navigate.current("/settings");
```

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

## New-page HMR

Thanks to `fsRouter().getHandler()`, adding or deleting a page is picked up automatically! You don't need to manually wire up any file system watchers or manually invalidate route caches.

## Demo

```sh
cd demo && bun install && bun run dev
```
