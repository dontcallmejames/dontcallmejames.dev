/**
 * Prefix an internal path with the configured base (import.meta.env.BASE_URL).
 * Every internal href/src goes through this so the root build ('/') and the
 * repository-prefix preview build ('/dontcallmejames.dev/') both resolve.
 *
 *   withBase('/')                 -> '/'                      | '/dontcallmejames.dev/'
 *   withBase('/projects/')        -> '/projects/'             | '/dontcallmejames.dev/projects/'
 *   withBase('projects/veyra/')   -> '/projects/veyra/'       | '/dontcallmejames.dev/projects/veyra/'
 *   withBase('/#p-veyra')         -> '/#p-veyra'              | '/dontcallmejames.dev/#p-veyra'
 *
 * Absolute URLs (scheme:// or //host), mailto:/tel:/data: and bare '#fragment'
 * links are returned unchanged.
 */
export function withBase(path: string): string {
  if (/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(path)) return path;
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const rel = path.startsWith('/') ? path : `/${path}`;
  return `${base}${rel}`;
}

/** Absolute URL on the production site (canonical, og:image). */
export function absoluteUrl(path: string, site: URL | string | undefined): string {
  const origin = site ? new URL(site.toString()) : new URL('https://dontcallmejames.dev');
  return new URL(withBase(path), origin).toString();
}
