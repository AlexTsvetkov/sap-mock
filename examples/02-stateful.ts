/**
 * Example 02 — Stateful mocks, interactions() and verify().
 * =========================================================
 *
 * Run it:
 *   npx tsx examples/02-stateful.ts
 *
 * WHAT THIS TEACHES
 * -----------------
 * Real backends have state: you POST a resource, then GET it back. sap-mock
 * supports this because a responder is a function `(req, state) => MockResponse`
 * and every stub on a server shares the SAME `state` map. So a POST handler can
 * write into `state`, and a later GET handler can read it back.
 *
 * Two more features are shown here:
 *   - PARAMS_KEY: captured path-template params (e.g. `:id`) are exposed to the
 *     responder via `state.get(PARAMS_KEY)`.
 *   - interactions() / verify(): the server records every request/response, and
 *     `verify(partial)` asserts that some recorded request matched a partial
 *     spec — the basis of contract testing.
 */

import {
  MockServer,
  PARAMS_KEY,
  type MockRequest,
  type MockResponse,
} from "../src/index.js";

function show(label: string, res: MockResponse): void {
  console.log(`  ${label} -> ${res.status} ${JSON.stringify(res.body)}`);
}

function main(): void {
  console.log("sap-mock :: example 02 :: stateful POST-then-GET + verify()");

  const server = new MockServer();

  // A tiny in-mock "order store" lives inside the shared state map under this
  // key. Both handlers below close over the same `state`.
  const ORDERS_KEY = "orders";

  server
    // POST /orders — create an order. The responder mutates shared state.
    .stub({
      id: "create-order",
      when: { method: "POST", path: "/orders" },
      respond: (req: MockRequest, state: Map<string, unknown>): MockResponse => {
        const store = (state.get(ORDERS_KEY) as Map<string, unknown>) ?? new Map<string, unknown>();
        const body = (req.body ?? {}) as Record<string, unknown>;
        const id = `ORD-${store.size + 1}`;
        const record = { id, ...body, status: "CREATED" };
        store.set(id, record);
        state.set(ORDERS_KEY, store); // persist back into shared state
        return { status: 201, body: record };
      },
    })
    // GET /orders/:id — read it back. The responder reads BOTH the captured
    // path param (via PARAMS_KEY) AND the store written by the POST handler.
    .stub({
      id: "get-order",
      when: { method: "GET", path: "/orders/:id" },
      respond: (_req: MockRequest, state: Map<string, unknown>): MockResponse => {
        const params = (state.get(PARAMS_KEY) ?? {}) as Record<string, string>;
        const store = (state.get(ORDERS_KEY) as Map<string, unknown>) ?? new Map<string, unknown>();
        const record = store.get(params.id);
        return record
          ? { status: 200, body: record }
          : { status: 404, body: { error: "not found", id: params.id } };
      },
    });

  // 1. Create two orders. Each POST writes into the shared store.
  console.log("\nCreate orders:");
  const created1 = server.handle({ method: "POST", path: "/orders", body: { sku: "PROD-1", qty: 2 } });
  show("POST /orders {sku:PROD-1}", created1);
  const created2 = server.handle({ method: "POST", path: "/orders", body: { sku: "PROD-2", qty: 5 } });
  show("POST /orders {sku:PROD-2}", created2);

  // 2. Read them back by the ids the POST handler assigned.
  console.log("\nRead them back (state persisted across calls):");
  show("GET /orders/ORD-1", server.handle({ method: "GET", path: "/orders/ORD-1" }));
  show("GET /orders/ORD-2", server.handle({ method: "GET", path: "/orders/ORD-2" }));
  show("GET /orders/ORD-999 (missing)", server.handle({ method: "GET", path: "/orders/ORD-999" }));

  // 3. interactions(): every request/response pair, in order, with the id of
  //    the stub that matched (null for the 404 fall-through / unmatched).
  console.log("\nRecorded interactions:");
  for (const it of server.interactions()) {
    console.log(
      `  [${it.matchedStubId ?? "—"}] ${it.request.method} ${it.request.path} -> ${it.response.status}`,
    );
  }

  // 4. verify(): contract-style assertions. Only the fields you list are
  //    checked (subset for query/headers; exact for method/path; deep-ish
  //    equality for body).
  console.log("\nContract assertions with verify():");
  console.log("  saw a POST /orders?                    ", server.verify({ method: "POST", path: "/orders" }));
  console.log("  saw POST /orders body {sku:PROD-1,qty:2}?", server.verify({ method: "POST", path: "/orders", body: { sku: "PROD-1", qty: 2 } }));
  console.log("  saw a GET /orders/ORD-2?               ", server.verify({ method: "GET", path: "/orders/ORD-2" }));
  console.log("  saw a DELETE anywhere? (expected false)", server.verify({ method: "DELETE" }));

  // 5. reset() clears interactions, per-run state AND stub `times` budgets.
  server.reset();
  console.log(`\nAfter reset(): ${server.interactions().length} interactions recorded.`);
}

main();
