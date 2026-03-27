import { watch, readdirSync } from 'fs';
import { join } from 'path';

interface FSRouterOptions {
  dir?: string;
  dirName?: string;
  style?: 'nextjs';
  assetPrefix?: string;
  development?: boolean;
}

export class FSRouter {
  constructor(
    private options: FSRouterOptions,
    private index: any
  ) {
    const pagesDir = this.options.dir || join(process.cwd(), 'pages');
    const sentinel = join(pagesDir, '.routes.ts');

    function pageFiles(dir: string) {
      try {
        return readdirSync(dir, { recursive: true })
          .filter((f): f is string => typeof f === 'string' && !f.startsWith('.'))
          .sort()
          .join('\n');
      } catch {
        return '';
      }
    }

    let known = pageFiles(pagesDir);

    // Start watcher for hot-reloading new files
    if (process.env.NODE_ENV !== 'production') {
      try {
        watch(pagesDir, { recursive: true }, (_, f) => {
          if (!f || f.startsWith('.')) return;
          const current = pageFiles(pagesDir);
          if (current === known) return;
          known = current;
          Bun.write(sentinel, Date.now().toString());
        });
      } catch (e) {
        console.warn('FSRouter: File watcher could not be started', e);
      }
    }
  }

  get handler() {
    return this.index;
  }
}
