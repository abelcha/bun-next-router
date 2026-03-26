import React from "react";
import { pages, layouts, cb } from "bun-fs-router";

type Page = React.ComponentType<any>;

function matchRoute(pathname: string): [Page | null, Record<string, string>] {
  for (const [pattern, entry] of pages) {
    const patParts = pattern.split("/");
    const pathParts = pathname.split("/");
    if (patParts.length !== pathParts.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < patParts.length; i++) {
      const pp = patParts[i]!, seg = pathParts[i]!;
      if (pp.startsWith(":")) params[pp.slice(1)] = decodeURIComponent(seg);
      else if (pp !== seg) { ok = false; break; }
    }
    if (ok) return [entry.mod.default, params];
  }
  return [null, {}];
}

function matchLayouts(pathname: string): Page[] {
  const parts = pathname.split("/").filter(Boolean);
  const prefixes = ["/", ...parts.map((_, i) => "/" + parts.slice(0, i + 1).join("/"))];
  return prefixes.flatMap(prefix => {
    const found = layouts.find(([lp]) => lp === prefix);
    return found ? [found[1]] : [];
  });
}

export const navigate = { current: (_: string) => {} };

const pathnameRef = { current: location.pathname };

export default function Router() {
  const [, bump] = React.useReducer(x => x + 1, 0);
  const [params, setParams] = React.useState<Record<string, string>>({});

  function go(pathname: string) {
    pathnameRef.current = pathname;
    const [, p] = matchRoute(pathname);
    setParams(p);
    bump();
  }

  React.useEffect(() => {
    navigate.current = (pathname: string) => {
      history.pushState(null, "", pathname);
      go(pathname);
    };
    go(location.pathname);
    const onPop = () => go(location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      const a = (e.target as Element).closest("a");
      if (!a) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      navigate.current(url.pathname);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const [Page] = matchRoute(pathnameRef.current);
  if (!Page) return <h1>404</h1>;

  const wrappingLayouts = matchLayouts(pathnameRef.current);
  return wrappingLayouts.reduceRight<React.ReactNode>(
    (children, Layout) => <Layout params={params}>{children}</Layout>,
    <Page params={params} />
  ) as React.ReactElement;
}

// HMR: re-render on page/layout updates
cb.onUpdate = () => navigate.current(pathnameRef.current);
