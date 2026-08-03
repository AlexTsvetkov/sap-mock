# sap-mock

**SAP-backend contract-mock and contract-testing service — realistic, stateful fixtures for CPQ/CPS/S4/CRM so you can develop and test offline.**

**🌐 Live site: https://alextsvetkov.github.io/sap-mock/**

> ✅ **Status:** working core. A real, tested implementation of the core capability runs offline (no live SAP Commerce instance needed); unit tests pass in CI. Not yet a production product — see [Roadmap](#roadmap) for what would make it one.

**Stack:** Node 20 + TypeScript.

---

## The problem

Every project rebuilds mocks for the SAP backend landscape (CPQ, CPS, S/4, CRM, C4C, MDG) and has no contract testing across the OCC ↔ microservice ↔ lambda ↔ SAP boundaries. WireMock/Pact are generic; the value is the curated SAP fixtures nobody wants to rebuild.

## The solution

A **library of SAP-backend mock templates** (stateful, realistic fixtures per system) plus a **contract-testing framework** that validates the boundaries in CI, driven from OpenAPI/AsyncAPI specs.

See the [project site](https://alextsvetkov.github.io/sap-mock/) for the full benefits narrative.

## Design principles

1. **Curated fixtures are the asset** — Realistic, stateful SAP responses out of the box — not blank stubs.
2. **Offline-first development** — Run the whole mesh with no backend connectivity.
3. **Contracts in CI** — Validate every integration boundary against its spec on every build.
4. **Spec-driven** — Mocks and contract tests derive from the same OpenAPI/AsyncAPI source.

## Core abstraction

`MockServer` — Serves curated, stateful SAP-backend fixtures and records interactions for contract verification.

## Features

| Capability | Description |
|------------|-------------|
| `Mock packs` | Stateful CPQ/CPS/S4/CRM fixtures. |
| `Mock server` | Serve fixtures with scenario state. |
| `Contract broker` | Pact-style boundary verification. |
| `CI runners` | Fail builds on contract breaks. |

## Quick start

```bash
npm install
npm run build
npm test
```

## Usage

These snippets are distilled from the runnable examples below; the `Output:` blocks are the real captured stdout.

### Register stubs (exact + `:param`) and handle requests

```ts
import { MockServer } from "sap-mock";

const server = new MockServer();
server
  .stub({ id: "health", when: { method: "GET", path: "/health" },
          respond: { status: 200, body: { status: "UP" } } })
  .stub({ id: "get-order", when: { method: "GET", path: "/orders/:id" },
          respond: { status: 200, body: { kind: "order" } } });

const health = server.handle({ method: "GET", path: "/health" });
console.log("GET /health ->", health.status, JSON.stringify(health.body));

const order = server.handle({ method: "GET", path: "/orders/4711" });
console.log("GET /orders/4711 ->", order.status, JSON.stringify(order.body));

// no stub matches -> built-in 404
const miss = server.handle({ method: "GET", path: "/nope" });
console.log("GET /nope ->", miss.status, JSON.stringify(miss.body));
```

Output:

```text
GET /health -> 200 {"status":"UP"}
GET /orders/4711 -> 200 {"kind":"order"}
GET /nope -> 404 {"error":"no stub matched","method":"GET","path":"/nope"}
```

### Stateful POST-then-GET + `verify()`

```ts
import { MockServer, PARAMS_KEY, type MockRequest, type MockResponse } from "sap-mock";

const server = new MockServer();
const ORDERS_KEY = "orders";

server
  .stub({
    id: "create-order",
    when: { method: "POST", path: "/orders" },
    respond: (req: MockRequest, state: Map<string, unknown>): MockResponse => {
      const store = (state.get(ORDERS_KEY) as Map<string, unknown>) ?? new Map();
      const id = `ORD-${store.size + 1}`;
      const record = { id, ...(req.body as object), status: "CREATED" };
      store.set(id, record);
      state.set(ORDERS_KEY, store);          // persist into shared state
      return { status: 201, body: record };
    },
  })
  .stub({
    id: "get-order",
    when: { method: "GET", path: "/orders/:id" },
    respond: (_req, state: Map<string, unknown>): MockResponse => {
      const params = (state.get(PARAMS_KEY) ?? {}) as Record<string, string>;
      const store = (state.get(ORDERS_KEY) as Map<string, unknown>) ?? new Map();
      const record = store.get(params.id);
      return record ? { status: 200, body: record } : { status: 404, body: { error: "not found" } };
    },
  });

const created = server.handle({ method: "POST", path: "/orders", body: { sku: "PROD-1", qty: 2 } });
console.log("POST /orders ->", created.status, JSON.stringify(created.body));

const read = server.handle({ method: "GET", path: "/orders/ORD-1" });   // state persisted
console.log("GET /orders/ORD-1 ->", read.status, JSON.stringify(read.body));

console.log("verify POST /orders?", server.verify({ method: "POST", path: "/orders" }));
console.log("verify DELETE anywhere?", server.verify({ method: "DELETE" }));
```

Output:

```text
POST /orders -> 201 {"id":"ORD-1","sku":"PROD-1","qty":2,"status":"CREATED"}
GET /orders/ORD-1 -> 200 {"id":"ORD-1","sku":"PROD-1","qty":2,"status":"CREATED"}
verify POST /orders? true
verify DELETE anywhere? false
```

## Examples

Runnable, heavily-commented tutorials live in [`examples/`](./examples/). Run any of
them with `tsx` (already a dev dependency) — no build step, fully offline:

| Example | Run it | Teaches |
|---------|--------|---------|
| `examples/01-basic-stubbing.ts` | `npx tsx examples/01-basic-stubbing.ts` | Registering stubs and how matching works: exact match, path-template `:param`, single wildcard `*`, query/header subset matching, and the `times` exhaustion budget. |
| `examples/02-stateful.ts` | `npx tsx examples/02-stateful.ts` | Stateful POST-then-GET via the shared `state` map, reading captured params through `PARAMS_KEY`, plus `interactions()` and `verify()` for contract assertions. |
| `examples/03-sap-fixtures.ts` | `npx tsx examples/03-sap-fixtures.ts` | The curated SAP fixtures: `cpqPriceStub()` (CPQ price quote) and `s4ContractStub()` (S/4 sales contract), wired into a server and called. |

## Roadmap

- [x] Implement the core capability with real logic + unit tests.
- [ ] Broaden coverage (more rules/edge cases) beyond the first working version.
- [ ] Wire against a live SAP Commerce / BTP environment.
- [ ] Publish artifacts and usage docs.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Conventional commits; generated code stays out of version control.

## License

[MIT](./LICENSE) © 2026 Aliaksandr Tsviatkou

## Honest assessment

> From the v2 self-critical analysis. Scores use **Gap · Value · Moat · Time-to-revenue · Risk** (for Risk, **higher = safer**). Prior art is named deliberately — "no competitor" is almost never true.

**Scores:** Gap 3 · Value 3 · Moat 3 · TTR 3 · Risk 3

- **Prior art / competition.** WireMock / Pact / Microcks are generic. The asset is curated SAP fixtures.
- **True differentiator.** The curated (synthetic) SAP-backend fixture library + contract testing across boundaries.
- **Kill criterion.** If teams keep hand-rolling WireMock stubs, the fixture library isn't compelling enough.
- **Verdict.** **OSS + fixtures.** Keep all fixtures synthetic/generic — never customer or internal payloads.

See the full landscape, go-to-market and the **IP / conflict-of-interest** discussion in [sap-commerce-general-ideas-for-startup.md](https://github.com/AlexTsvetkov/sap-commerce-ideas-for-projects/blob/main/ideas-for-startup/sap-commerce-general-ideas-for-startup.md).

---

*Part of a backend tooling suite for SAP Commerce Cloud. See [`commerce-mcp`](https://github.com/AlexTsvetkov/commerce-mcp) for the AI-native flagship.*
