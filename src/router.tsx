import React from 'react';

type Page = React.ComponentType<any>;

export type PageEntry = { mod: { default: Page } };
export type RouterRegistry = {
  pages: [string, PageEntry][];
  layouts: [string, Page][];
  cb: { onUpdate?: (() => void) | null };
};

class ErrorBoundary extends React.Component<
  { fallback: Page; children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (this.state.error) {
      const Fallback = this.props.fallback;
      return <Fallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

function matchRoute(
  pages: RouterRegistry['pages'],
  pathname: string
): [Page | null, Record<string, string>] {
  for (const [pattern, entry] of pages) {
    if (pattern === '/_404' || pattern === '/_error') continue;

    const patParts = pattern.split('/').filter(Boolean);
    const pathParts = pathname.split('/').filter(Boolean);
    const catchAllIndex = patParts.findIndex((p) => p.startsWith('*'));

    if (catchAllIndex === -1 && patParts.length !== pathParts.length) continue;

    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < patParts.length; i++) {
      const pp = patParts[i]!;
      if (pp.startsWith('*')) {
        params[pp.slice(1)] = pathParts.slice(i).map(decodeURIComponent).join('/');
        break;
      }
      const seg = pathParts[i];
      if (seg === undefined) {
        ok = false;
        break;
      }
      if (pp.startsWith(':')) params[pp.slice(1)] = decodeURIComponent(seg);
      else if (pp !== seg) {
        ok = false;
        break;
      }
    }
    if (ok) return [entry.mod.default, params];
  }
  return [null, {}];
}

function matchLayouts(layouts: RouterRegistry['layouts'], pathname: string): Page[] {
  const parts = pathname.split('/').filter(Boolean);
  const prefixes = ['/', ...parts.map((_, i) => '/' + parts.slice(0, i + 1).join('/'))];
  return prefixes.flatMap((prefix) => {
    const found = layouts.find(([lp]) => lp === prefix);
    return found ? [found[1]] : [];
  });
}

export const navigate = { current: (_: string, __?: boolean) => {} };
const locationRef = {
  current:
    typeof location !== 'undefined' ? location.pathname + location.search + location.hash : '/',
};

function getPathname(href: string) {
  try {
    return new URL(href, location.origin).pathname;
  } catch {
    return href.split('?')[0]!;
  }
}

export function Link({
  href,
  children,
  replace,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; replace?: boolean }) {
  return (
    <a
      href={href}
      {...props}
      onClick={(e) => {
        if (props.onClick) props.onClick(e);
        if (
          !e.defaultPrevented &&
          e.button === 0 &&
          (!e.target || (e.target as any).target !== '_blank')
        ) {
          e.preventDefault();
          navigate.current(href, replace);
        }
      }}
    >
      {children}
    </a>
  );
}

export default function Router({
  base = '',
  registry,
}: {
  base?: string;
  registry: RouterRegistry;
}) {
  const { pages, layouts, cb } = registry;
  const [, bump] = React.useReducer((x) => x + 1, 0);
  const [params, setParams] = React.useState<Record<string, string>>({});

  function strip(pathname: string) {
    return base && pathname.startsWith(base) ? pathname.slice(base.length) || '/' : pathname;
  }

  function go(href: string) {
    locationRef.current = href;
    const pathname = getPathname(href);
    const [, p] = matchRoute(pages, strip(pathname));
    setParams(p);
    bump();
  }

  React.useEffect(() => {
    cb.onUpdate = () => navigate.current(locationRef.current);
    navigate.current = (href: string, replace = false) => {
      const current = location.pathname + location.search + location.hash;
      if (href === current) return;
      if (replace) {
        history.replaceState(null, '', href);
      } else {
        history.pushState(null, '', href);
      }
      go(href);
    };
    go(location.pathname + location.search + location.hash);
    const onPop = () => go(location.pathname + location.search + location.hash);
    window.addEventListener('popstate', onPop);
    // Keep locationRef in sync when nuqs (or any library) mutates history without triggering popstate
    const onNuqs = () => {
      locationRef.current = location.pathname + location.search + location.hash;
    };
    window.addEventListener('nuqs:pushState' as any, onNuqs);
    window.addEventListener('nuqs:replaceState' as any, onNuqs);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('nuqs:pushState' as any, onNuqs);
      window.removeEventListener('nuqs:replaceState' as any, onNuqs);
    };
  }, []);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented) return;
      const a = (e.target as Element).closest('a');
      if (!a) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      if (base && !url.pathname.startsWith(base)) return;
      e.preventDefault();
      navigate.current(url.pathname + url.search + url.hash);
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const [Page] = matchRoute(pages, strip(getPathname(locationRef.current)));

  let Content = Page;
  if (!Content) {
    const NotFoundRoute = pages.find(([p]) => p === '/_404');
    Content = NotFoundRoute ? NotFoundRoute[1].mod.default : () => <h1>404 Not Found</h1>;
  }

  const ErrorRoute = pages.find(([p]) => p === '/_error');
  const ErrorFallback = ErrorRoute
    ? ErrorRoute[1].mod.default
    : ({ error }: { error: Error }) => (
        <div style={{ padding: '20px', color: 'red', fontFamily: 'monospace' }}>
          <h2>Runtime Error</h2>
          <pre>{error.message}</pre>
        </div>
      );

  const wrappingLayouts = matchLayouts(layouts, getPathname(locationRef.current));
  const element = wrappingLayouts.reduceRight<React.ReactNode>(
    (children, Layout) => <Layout params={params}>{children}</Layout>,
    <Content params={params} />
  ) as React.ReactElement;

  return <ErrorBoundary fallback={ErrorFallback}>{element}</ErrorBoundary>;
}
