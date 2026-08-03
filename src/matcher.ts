/**
 * Pure matching primitives for the mock engine.
 *
 * These functions have no state of their own; they answer "does this request
 * match this matcher?" and, for paths, "what params did the template capture?".
 */
import type { MockRequest, RequestMatcher } from "./types.js";

/** Result of attempting to match a path template against a concrete path. */
export interface PathMatch {
  matched: boolean;
  /** Captured `:param` values, keyed by param name. */
  params: Record<string, string>;
}

/** Split a path into non-empty segments, ignoring a trailing slash. */
function segments(path: string): string[] {
  return path.split("/").filter((s) => s.length > 0);
}

/**
 * Match a `:param` / `*` template against a concrete path.
 *
 * Segment counts must be equal. `:name` captures the concrete segment,
 * `*` matches any single segment without capturing, and literals must
 * be exactly equal.
 */
export function matchPath(template: string, actual: string): PathMatch {
  const tSegs = segments(template);
  const aSegs = segments(actual);
  const params: Record<string, string> = {};

  if (tSegs.length !== aSegs.length) return { matched: false, params };

  for (let i = 0; i < tSegs.length; i++) {
    const t = tSegs[i]!;
    const a = aSegs[i]!;
    if (t === "*") continue;
    if (t.startsWith(":")) {
      params[t.slice(1)] = decodeURIComponent(a);
      continue;
    }
    if (t !== a) return { matched: false, params: {} };
  }
  return { matched: true, params };
}

/** Case-insensitive header subset check. */
function headersMatch(
  expected: Record<string, string> | undefined,
  actual: Record<string, string> | undefined,
): boolean {
  if (!expected) return true;
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(actual ?? {})) lower[k.toLowerCase()] = v;
  for (const [k, v] of Object.entries(expected)) {
    if (lower[k.toLowerCase()] !== v) return false;
  }
  return true;
}

/** Query subset check (exact string equality per listed key). */
function queryMatch(
  expected: Record<string, string> | undefined,
  actual: Record<string, string> | undefined,
): boolean {
  if (!expected) return true;
  const a = actual ?? {};
  for (const [k, v] of Object.entries(expected)) {
    if (a[k] !== v) return false;
  }
  return true;
}

/**
 * Decide whether `req` satisfies `matcher`, returning any captured path params.
 * When no `path` template is given, params is empty and the path is not constrained.
 */
export function matchRequest(
  matcher: RequestMatcher,
  req: MockRequest,
): PathMatch {
  const empty: PathMatch = { matched: false, params: {} };

  if (matcher.method && matcher.method.toUpperCase() !== req.method.toUpperCase()) {
    return empty;
  }

  let params: Record<string, string> = {};
  if (matcher.path !== undefined) {
    const pm = matchPath(matcher.path, req.path);
    if (!pm.matched) return empty;
    params = pm.params;
  }

  if (!queryMatch(matcher.query, req.query)) return empty;
  if (!headersMatch(matcher.headers, req.headers)) return empty;
  if (matcher.body && !matcher.body(req.body)) return empty;

  return { matched: true, params };
}
