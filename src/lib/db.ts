// The D1 database bound to the Pages project as DB (wrangler.toml). Signups, enquiries and counts are
// written here first; the webhook and email routes, when configured, only notify.
//
// The binding is read from the request context next-on-pages puts on globalThis under this symbol, which
// is what its getRequestContext() reads (dist/api/index.js in @cloudflare/next-on-pages 1.13). Importing
// that package instead would pull Cloudflare's global types into the whole app's type check.

const REQUEST_CONTEXT = Symbol.for('__cloudflare-request-context__')

export interface Db {
  prepare(query: string): { bind(...values: unknown[]): { run(): Promise<unknown> } }
}

/** The bound database, or null outside Cloudflare. Node tests set globalThis.__AA_DB to a fake. */
export function db(): Db | null {
  const g = globalThis as { __AA_DB?: Db } & Record<symbol, { env?: { DB?: Db } } | undefined>
  return g.__AA_DB ?? g[REQUEST_CONTEXT]?.env?.DB ?? null
}
