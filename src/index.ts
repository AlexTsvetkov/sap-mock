/**
 * sap-mock — an in-memory, stateful, transport-agnostic mock engine for
 * SAP backend contracts (CPQ / CPS / S4 / CRM).
 *
 * It is a pure request-matching engine: feed it a `MockRequest`, it finds the
 * first matching `Stub`, records the interaction, and returns a `MockResponse`.
 * There is no real network here — that is deliberate, so the whole thing is a
 * function you can unit-test. Wire it to any transport (http, fetch handler,
 * test harness) at the edges.
 */
import type {
  MockRequest,
  MockResponse,
  RecordedInteraction,
  Stub,
} from "./types.js";
import { matchRequest } from "./matcher.js";

export type {
  MockRequest,
  MockResponse,
  RecordedInteraction,
  RequestMatcher,
  Responder,
  Stub,
} from "./types.js";

/**
 * State-map key under which captured path-template params are exposed to
 * responder functions, e.g. for `/orders/:id` a responder can read
 * `state.get(PARAMS_KEY)` to obtain `{ id: "123" }`.
 */
export const PARAMS_KEY = "__params" as const;

interface RegisteredStub {
  stub: Stub;
  /** Remaining matches allowed; undefined = unlimited. */
  remaining: number | undefined;
}

export class MockServer {
  private stubs: RegisteredStub[] = [];
  private recorded: RecordedInteraction[] = [];
  /** Shared, per-run state map handed to responder functions. */
  private state = new Map<string, unknown>();

  /** Human-readable description of what this component does. */
  describe(): string {
    return "sap-mock: SAP-backend contract-mock and contract-testing service — realistic, stateful fixtures for CPQ/CPS/S4/CRM so you can develop and test offline.";
  }

  /** Register a stub. Fluent — returns `this`. */
  stub(s: Stub): this {
    this.stubs.push({ stub: s, remaining: s.times });
    return this;
  }

  /**
   * Handle a request: find the FIRST matching, non-exhausted stub, record the
   * interaction, and return its response. Stubs with a `times` budget are
   * decremented and become exhausted when the budget hits zero. If nothing
   * matches, a 404 is returned (and still recorded).
   */
  handle(req: MockRequest): MockResponse {
    for (const reg of this.stubs) {
      if (reg.remaining !== undefined && reg.remaining <= 0) continue;

      const result = matchRequest(reg.stub.when, req);
      if (!result.matched) continue;

      if (reg.remaining !== undefined) reg.remaining -= 1;

      // Expose captured path params to the responder via the shared state map.
      this.state.set(PARAMS_KEY, result.params);

      const responder = reg.stub.respond;
      const response =
        typeof responder === "function"
          ? responder(req, this.state)
          : responder;

      this.record(req, response, reg.stub.id ?? null);
      return response;
    }

    const response: MockResponse = {
      status: 404,
      body: { error: "no stub matched", method: req.method, path: req.path },
    };
    this.record(req, response, null);
    return response;
  }

  /** All recorded interactions, in the order they were handled. */
  interactions(): RecordedInteraction[] {
    return [...this.recorded];
  }

  /**
   * Contract assertion: was at least one recorded request matching the given
   * partial seen? Only the provided fields are checked (subset semantics for
   * query/headers; exact for method; deep-ish equality for body).
   */
  verify(expected: Partial<MockRequest>): boolean {
    return this.recorded.some(({ request }) => this.matchesPartial(expected, request));
  }

  /** Clear interactions, per-run state, AND stub exhaustion counters. */
  reset(): void {
    this.recorded = [];
    this.state = new Map<string, unknown>();
    for (const reg of this.stubs) reg.remaining = reg.stub.times;
  }

  private record(
    request: MockRequest,
    response: MockResponse,
    matchedStubId: string | null,
  ): void {
    this.recorded.push({ request, response, matchedStubId });
  }

  private matchesPartial(
    expected: Partial<MockRequest>,
    actual: MockRequest,
  ): boolean {
    if (expected.method && expected.method.toUpperCase() !== actual.method.toUpperCase()) {
      return false;
    }
    if (expected.path !== undefined && expected.path !== actual.path) return false;

    if (expected.query) {
      const a = actual.query ?? {};
      for (const [k, v] of Object.entries(expected.query)) {
        if (a[k] !== v) return false;
      }
    }

    if (expected.headers) {
      const lower: Record<string, string> = {};
      for (const [k, v] of Object.entries(actual.headers ?? {})) {
        lower[k.toLowerCase()] = v;
      }
      for (const [k, v] of Object.entries(expected.headers)) {
        if (lower[k.toLowerCase()] !== v) return false;
      }
    }

    if ("body" in expected) {
      if (JSON.stringify(expected.body) !== JSON.stringify(actual.body)) return false;
    }

    return true;
  }
}
