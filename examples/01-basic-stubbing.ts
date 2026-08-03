/**
 * Example 01 — Basic stubbing & request matching.
 * ===============================================
 *
 * Run it:
 *   npx tsx examples/01-basic-stubbing.ts
 *
 * WHAT THIS TEACHES
 * -----------------
 * sap-mock is a pure, transport-agnostic request-matching engine. You register
 * `Stub`s on a `MockServer`; each stub pairs a `when` matcher with a `respond`
 * (either a static `MockResponse` or a `(req, state) => MockResponse` function).
 * You then feed the server a `MockRequest` via `handle()` and it returns the
 * response of the FIRST matching, non-exhausted stub — or a 404 if none match.
 *
 * There is no real network here on purpose: the whole engine is a function you
 * can unit-test. This example focuses on the three ways matchers select a stub:
 *   1. exact match          — method + literal path
 *   2. path-template :param — `/orders/:id` captures `id`
 *   3. single wildcard `*`  — matches any one path segment
 * plus query/header subset matching and the `times` (exhaustion) budget.
 */

import { MockServer, type MockRequest, type MockResponse } from "../src/index.js";

/** Log a request and the response the server produced for it. */
function call(server: MockServer, label: string, req: MockRequest): MockResponse {
  const res = server.handle(req);
  console.log(`\n> ${label}`);
  console.log(`  request : ${req.method} ${req.path}${req.query ? " " + JSON.stringify(req.query) : ""}`);
  console.log(`  response: ${res.status} ${JSON.stringify(res.body)}`);
  return res;
}

function main(): void {
  console.log("sap-mock :: example 01 :: basic stubbing & matching");

  const server = new MockServer();
  console.log(`\n${server.describe()}`);

  server
    // 1. EXACT MATCH — method + literal path. A static response object.
    .stub({
      id: "health",
      when: { method: "GET", path: "/health" },
      respond: { status: 200, body: { status: "UP" } },
    })
    // 2. PATH TEMPLATE with a :param. The responder is a function that reads the
    //    captured param from the shared state map (see 02 for more on state).
    //    Here we just show a static body that ignores the param.
    .stub({
      id: "get-order",
      when: { method: "GET", path: "/orders/:id" },
      respond: { status: 200, body: { kind: "order", note: "matched /orders/:id" } },
    })
    // 3. WILDCARD — `*` matches ANY single segment. `/catalog/*` answers
    //    `/catalog/anything` but NOT `/catalog/a/b` (segment counts must match).
    .stub({
      id: "catalog-wild",
      when: { method: "GET", path: "/catalog/*" },
      respond: { status: 200, body: { kind: "catalog-entry" } },
    })
    // 4. QUERY + HEADER SUBSET — every listed key/value must be present. Extra
    //    query params/headers on the request are ignored (subset semantics).
    //    Headers are matched case-insensitively.
    .stub({
      id: "search-active",
      when: { method: "GET", path: "/search", query: { status: "active" }, headers: { "x-api-key": "secret" } },
      respond: { status: 200, body: { results: ["A", "B"] } },
    })
    // 5. TIMES BUDGET — this stub may match at most twice; after that it is
    //    exhausted and the server falls through (to a 404 here).
    .stub({
      id: "one-time-token",
      when: { method: "POST", path: "/token" },
      respond: { status: 201, body: { token: "t-123" } },
      times: 2,
    });

  // --- exact match ---
  call(server, "exact match /health", { method: "GET", path: "/health" });

  // --- path template :param (id is captured internally as { id: "4711" }) ---
  call(server, "path template /orders/4711", { method: "GET", path: "/orders/4711" });

  // --- wildcard: one segment matches, two segments do NOT ---
  call(server, "wildcard /catalog/electronics (matches)", { method: "GET", path: "/catalog/electronics" });
  call(server, "wildcard /catalog/a/b (no match -> 404)", { method: "GET", path: "/catalog/a/b" });

  // --- query + header subset: present -> match; missing header -> no match ---
  call(server, "query+header present (match)", {
    method: "GET",
    path: "/search",
    query: { status: "active", page: "1" }, // extra `page` ignored
    headers: { "X-API-Key": "secret" }, // case-insensitive name
  });
  call(server, "missing header (no match -> 404)", {
    method: "GET",
    path: "/search",
    query: { status: "active" },
  });

  // --- times budget: first two POSTs succeed, third is exhausted -> 404 ---
  call(server, "POST /token #1 (201)", { method: "POST", path: "/token" });
  call(server, "POST /token #2 (201)", { method: "POST", path: "/token" });
  call(server, "POST /token #3 (exhausted -> 404)", { method: "POST", path: "/token" });

  // --- unmatched path -> built-in 404 (still recorded) ---
  call(server, "unknown path (404)", { method: "GET", path: "/nope" });

  console.log(`\nTotal interactions recorded: ${server.interactions().length}`);
}

main();
