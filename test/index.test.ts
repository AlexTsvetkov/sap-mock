import { describe, it, expect, beforeEach } from "vitest";
import {
  MockServer,
  PARAMS_KEY,
  type MockRequest,
  type MockResponse,
} from "../src/index.js";
import { cpqPriceStub, s4ContractStub } from "../src/fixtures.js";

describe("MockServer", () => {
  let server: MockServer;

  beforeEach(() => {
    server = new MockServer();
  });

  it("describes itself", () => {
    expect(server.describe().startsWith("sap-mock")).toBe(true);
  });

  it("matches exactly on method + path and returns a static response", () => {
    server.stub({
      id: "health",
      when: { method: "GET", path: "/health" },
      respond: { status: 200, body: { ok: true } },
    });

    const res = server.handle({ method: "GET", path: "/health" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    // method mismatch -> falls through to 404
    expect(server.handle({ method: "POST", path: "/health" }).status).toBe(404);
    // method matching is case-insensitive
    expect(server.handle({ method: "get", path: "/health" }).status).toBe(200);
  });

  it("extracts path-template params and exposes them to the responder", () => {
    server.stub({
      when: { method: "GET", path: "/orders/:id" },
      respond: (_req, state) => {
        const params = state.get(PARAMS_KEY) as Record<string, string>;
        return { status: 200, body: { id: params.id } };
      },
    });

    const res = server.handle({ method: "GET", path: "/orders/123" });
    expect(res.body).toEqual({ id: "123" });

    // different arity does not match
    expect(server.handle({ method: "GET", path: "/orders/123/lines" }).status).toBe(404);
  });

  it("supports the * wildcard segment", () => {
    server.stub({
      when: { method: "GET", path: "/files/*/meta" },
      respond: { status: 200, body: "meta" },
    });

    expect(server.handle({ method: "GET", path: "/files/abc/meta" }).status).toBe(200);
    expect(server.handle({ method: "GET", path: "/files/xyz/meta" }).body).toBe("meta");
    expect(server.handle({ method: "GET", path: "/files/meta" }).status).toBe(404);
  });

  it("matches query subset and header subset", () => {
    server.stub({
      id: "search",
      when: {
        method: "GET",
        path: "/search",
        query: { channel: "02" },
        headers: { authorization: "Bearer tok" },
      },
      respond: { status: 200, body: "hit" },
    });

    // extra query + header keys are allowed (subset semantics), header name case-insensitive
    const ok = server.handle({
      method: "GET",
      path: "/search",
      query: { channel: "02", runway: "CR" },
      headers: { Authorization: "Bearer tok", "x-trace": "1" },
    });
    expect(ok.status).toBe(200);

    // wrong query value -> no match
    expect(
      server.handle({ method: "GET", path: "/search", query: { channel: "01" }, headers: { authorization: "Bearer tok" } }).status,
    ).toBe(404);

    // missing required header -> no match
    expect(
      server.handle({ method: "GET", path: "/search", query: { channel: "02" } }).status,
    ).toBe(404);
  });

  it("matches on a body predicate", () => {
    server.stub({
      when: {
        method: "POST",
        path: "/quotes",
        body: (b) => (b as { channel?: string })?.channel === "03",
      },
      respond: { status: 201, body: "created" },
    });

    expect(server.handle({ method: "POST", path: "/quotes", body: { channel: "03" } }).status).toBe(201);
    expect(server.handle({ method: "POST", path: "/quotes", body: { channel: "01" } }).status).toBe(404);
  });

  it("supports stateful create-then-get via the shared state map", () => {
    server
      .stub({
        id: "create",
        when: { method: "POST", path: "/carts" },
        respond: (req, state) => {
          const body = req.body as { sku: string };
          const id = "cart-1";
          state.set(id, { id, sku: body.sku });
          return { status: 201, body: { id } };
        },
      })
      .stub({
        id: "get",
        when: { method: "GET", path: "/carts/:id" },
        respond: (_req, state) => {
          const params = state.get(PARAMS_KEY) as Record<string, string>;
          const stored = state.get(params.id);
          return stored
            ? { status: 200, body: stored }
            : { status: 404, body: { error: "not found" } };
        },
      });

    // GET before POST -> nothing stored yet
    expect(server.handle({ method: "GET", path: "/carts/cart-1" }).status).toBe(404);

    const created = server.handle({ method: "POST", path: "/carts", body: { sku: "SKU-9" } });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: "cart-1" });

    const fetched = server.handle({ method: "GET", path: "/carts/cart-1" });
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual({ id: "cart-1", sku: "SKU-9" });
  });

  it("exhausts a stub after `times` matches and falls through", () => {
    server.stub({
      id: "once",
      when: { method: "GET", path: "/token" },
      respond: { status: 200, body: "t" },
      times: 1,
    });

    expect(server.handle({ method: "GET", path: "/token" }).status).toBe(200);
    // second call: stub exhausted -> 404
    const second = server.handle({ method: "GET", path: "/token" });
    expect(second.status).toBe(404);
    expect(second.body).toEqual({ error: "no stub matched", method: "GET", path: "/token" });
  });

  it("returns a recorded 404 when nothing matches", () => {
    const res = server.handle({ method: "DELETE", path: "/nope" });
    expect(res.status).toBe(404);

    const recorded = server.interactions();
    expect(recorded).toHaveLength(1);
    expect(recorded[0]!.matchedStubId).toBeNull();
    expect(recorded[0]!.request.path).toBe("/nope");
  });

  it("records interactions in order with matched stub ids", () => {
    server.stub({ id: "a", when: { path: "/a" }, respond: { status: 200 } });
    server.handle({ method: "GET", path: "/a" });
    server.handle({ method: "GET", path: "/b" });

    const rec = server.interactions();
    expect(rec).toHaveLength(2);
    expect(rec[0]!.matchedStubId).toBe("a");
    expect(rec[0]!.response.status).toBe(200);
    expect(rec[1]!.matchedStubId).toBeNull();
    expect(rec[1]!.response.status).toBe(404);
  });

  it("verify() reports whether a partial request was seen", () => {
    server.stub({ when: { path: "/orders" }, respond: { status: 200 } });
    server.handle({
      method: "POST",
      path: "/orders",
      query: { dryRun: "true" },
      headers: { "X-Tenant": "acme" },
      body: { total: 42 },
    });

    expect(server.verify({ method: "POST", path: "/orders" })).toBe(true);
    expect(server.verify({ query: { dryRun: "true" } })).toBe(true);
    expect(server.verify({ headers: { "x-tenant": "acme" } })).toBe(true);
    expect(server.verify({ body: { total: 42 } })).toBe(true);
    expect(server.verify({ path: "/other" })).toBe(false);
    expect(server.verify({ body: { total: 99 } })).toBe(false);
  });

  it("reset() clears interactions, state, and stub exhaustion counters", () => {
    let counter = 0;
    server
      .stub({
        id: "once",
        when: { method: "GET", path: "/token" },
        respond: { status: 200 },
        times: 1,
      })
      .stub({
        when: { method: "GET", path: "/counter" },
        respond: (_req, state) => {
          const prev = (state.get("n") as number | undefined) ?? 0;
          counter = prev + 1;
          state.set("n", counter);
          return { status: 200, body: { n: counter } };
        },
      });

    server.handle({ method: "GET", path: "/token" });
    expect(server.handle({ method: "GET", path: "/token" }).status).toBe(404); // exhausted
    server.handle({ method: "GET", path: "/counter" });
    expect(server.interactions().length).toBeGreaterThan(0);

    server.reset();

    // interactions cleared
    expect(server.interactions()).toHaveLength(0);
    // exhaustion reset -> matches again
    expect(server.handle({ method: "GET", path: "/token" }).status).toBe(200);
    // per-run state cleared -> counter starts from 1 again
    expect(server.handle({ method: "GET", path: "/counter" }).body).toEqual({ n: 1 });
  });

  describe("fixtures", () => {
    it("cpqPriceStub returns a fabricated priced quote", () => {
      server.stub(cpqPriceStub());
      const res: MockResponse = server.handle({
        method: "POST",
        path: "/cpq/v1/price",
        body: { currency: "USD", items: [{ sku: "A" }, { sku: "B" }] },
      });
      expect(res.status).toBe(200);
      const body = res.body as { currency: string; netAmount: number; items: unknown[] };
      expect(body.currency).toBe("USD");
      expect(body.netAmount).toBe(2000);
      expect(body.items).toHaveLength(2);
    });

    it("s4ContractStub echoes the requested contract id from path params", () => {
      server.stub(s4ContractStub());
      const req: MockRequest = { method: "GET", path: "/s4/api/contracts/45000123" };
      const res = server.handle(req);
      expect(res.status).toBe(200);
      const body = res.body as { contractId: string; status: string };
      expect(body.contractId).toBe("45000123");
      expect(body.status).toBe("RELEASED");
    });
  });
});
