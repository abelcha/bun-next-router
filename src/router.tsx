import React from "react";
import { pages, layouts, cb } from "bun-fs-router";

type Page = React.ComponentType<any>;

class ErrorBoundary extends React.Component<{ fallback: Page, children: React.ReactNode }, { error: Error | null }> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      const Fallback = this.props.fallback;
      return <Fallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

function matchRoute(pathname: string): [Page | null, Record<string, string>] {
  for (const [pattern, entry] of pages) {
    if (pattern === "/_404" || pattern === "/_error") continue;

    const patParts = pattern.split("/").filter(Boolean);
    const pathParts = pathname.split("/").filter(Boolean);
    const catchAllIndex = patParts.findIndex(p => p.startsWith("*"));
    
    if (catchAllIndex === -1 && patParts.length !== pathParts.length) continue;
    
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < patParts.length; i++) {
      const pp = patParts[i]!;
      if (pp.startsWith("*")) {
        params[pp.slice(1)] = pathParts.slice(i).map(decodeURIComponent).join("/");
        break; 
      }
      
      const seg = pathParts[i];
      if (seg === undefined) { ok = false; break; }
      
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

export function Link({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a 
      href={href} 
      {...props} 
      onClick={(e) => {
        if (props.onClick) props.onClick(e);
        if (!e.defaultPrevented && e.button === 0 && (!e.target || (e.target as any).target !== '_blank')) {
          e.preventDefault();
          navigate.current(href);
        }
      }}
    >
      {children}
    </a>
  );
}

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
      if (pathname === location.pathname) return;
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
      if (e.defaultPrevented) return;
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
  
  let Content = Page;
  if (!Content) {
    const NotFoundRoute = pages.find(([p]) => p === "/_404");
    Content = NotFoundRoute ? NotFoundRoute[1].mod.default : () => <h1>404 Not Found</h1>;
  }

  const ErrorRoute = pages.find(([p]) => p === "/_error");
  const ErrorFallback = ErrorRoute ? ErrorRoute[1].mod.default : ({ error }: { error: Error }) => (
    <div style={{ padding: "20px", color: "red", fontFamily: "monospace" }}>
      <h2>Runtime Error</h2>
      <pre>{error.message}</pre>
    </div>
  );

  const wrappingLayouts = matchLayouts(pathnameRef.current);
  const element = wrappingLayouts.reduceRight<React.ReactNode>(
    (children, Layout) => <Layout params={params}>{children}</Layout>,
    <Content params={params} />
  ) as React.ReactElement;

  return <ErrorBoundary fallback={ErrorFallback}>{element}</ErrorBoundary>;
}

// HMR: re-render on page/layout updates
cb.onUpdate = () => navigate.current(pathnameRef.current);
