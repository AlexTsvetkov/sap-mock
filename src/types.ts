/**
 * Core contract types for the sap-mock request-matching engine.
 *
 * Everything here is transport-agnostic: a `MockRequest` is a plain data
 * object, not tied to any HTTP framework. This keeps the engine a pure,
 * fully-testable function-level matcher.
 */

/** A normalized, transport-agnostic representation of an inbound call. */
export interface MockRequest {
  /** HTTP-ish verb, e.g. "GET", "POST". Matched case-insensitively. */
  method: string;
  /** Request path, e.g. "/orders/123". */
  path: string;
  /** Query parameters as string pairs. */
  query?: Record<string, string>;
  /** Request headers as string pairs (names treated case-insensitively). */
  headers?: Record<string, string>;
  /** Parsed request body (already deserialized). */
  body?: unknown;
}

/** The canned response a stub returns. */
export interface MockResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * Declarative predicate describing which requests a stub answers.
 *
 * All provided fields must match (logical AND). Absent fields are ignored.
 */
export interface RequestMatcher {
  /** Exact method match (case-insensitive). */
  method?: string;
  /**
   * Path template. Supports:
   *  - literal segments: `/orders`
   *  - named params:      `/orders/:id`  -> captures `id`
   *  - single wildcard:   `/orders/*`    -> matches any one segment
   */
  path?: string;
  /** Query subset: every listed key/value must be present and equal. */
  query?: Record<string, string>;
  /** Header subset: every listed key/value must be present (case-insensitive name). */
  headers?: Record<string, string>;
  /** Optional arbitrary predicate over the request body. */
  body?: (body: unknown) => boolean;
}

/** A responder is either a static response or a function of request + shared state. */
export type Responder =
  | MockResponse
  | ((req: MockRequest, state: Map<string, unknown>) => MockResponse);

/** A registered stub: when the matcher matches, respond is used. */
export interface Stub {
  /** Optional identifier, surfaced on recorded interactions. */
  id?: string;
  /** The matcher deciding whether this stub applies. */
  when: RequestMatcher;
  /** Static response or a (req, state) responder function. */
  respond: Responder;
  /** Optional cap on how many times this stub may match before it is exhausted. */
  times?: number;
}

/** One recorded request/response pair, in the order it was handled. */
export interface RecordedInteraction {
  request: MockRequest;
  response: MockResponse;
  matchedStubId: string | null;
}
